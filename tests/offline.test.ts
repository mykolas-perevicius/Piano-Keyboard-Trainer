import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { fillServiceWorker } from '../offline/plugin'

const template = readFileSync(new URL('../offline/sw.js', import.meta.url), 'utf8')
const files = {
  'index.html': '<html>',
  'assets/index-abc.js': 'code',
  'assets/index-abc.js.map': 'map',
  'icon.svg': '<svg>',
  'sw.js': 'old',
}
const SCOPE = 'https://example.com/piano/'

/** Runs the service worker with just enough of a browser around it */
function start(stored: Map<string, Map<string, string>> = new Map(), code = fillServiceWorker(template, files)) {
  const handlers: Record<string, (event: unknown) => void> = {}
  const log: string[] = []
  const caches = {
    async open(name: string) {
      if (!stored.has(name)) stored.set(name, new Map())
      const entries = stored.get(name)!
      return {
        async addAll(requests: { url: string; cache: string }[]) {
          for (const { url, cache } of requests) entries.set(url, `stored, ${cache}`)
        },
        match: async (url: string) => entries.get(url),
      }
    },
    keys: async () => [...stored.keys()],
    delete: async (name: string) => stored.delete(name),
  }
  class Request {
    url: string
    cache: string
    constructor(url: string, { cache }: { cache: string }) {
      this.url = url
      this.cache = cache
    }
  }
  const self = {
    registration: { scope: SCOPE },
    addEventListener: (type: string, handler: (event: unknown) => void) => (handlers[type] = handler),
    skipWaiting: () => log.push('took over'),
  }
  runInNewContext(code, { self, caches, Request, URL, Set, Promise, fetch: async () => 'from the network' })

  return {
    stored,
    log,
    async send(type: string, event: object = {}) {
      let work: unknown
      handlers[type]({ ...event, waitUntil: (promise: unknown) => (work = promise) })
      await work
    },
    /** What a request gets, or undefined when it is left to the browser */
    async request(url: string, method = 'GET') {
      let response: unknown
      handlers.fetch({ request: { url, method }, respondWith: (promise: unknown) => (response = promise) })
      return response
    },
  }
}

test('the version changes with the files, and only then', () => {
  const version = (changes = {}) => /VERSION = "(\w+)"/.exec(fillServiceWorker(template, { ...files, ...changes }))![1]
  assert.equal(version(), version())
  assert.equal(version({ 'sw.js': 'other', 'assets/index-abc.js.map': 'other' }), version())
  assert.notEqual(version({ 'index.html': '<html lang>' }), version())
  assert.notEqual(version({ 'new.png': '' }), version())
})

test('all files are stored, those without a hash in their name past the browser cache', async () => {
  const worker = start()
  await worker.send('install')
  const [entries] = worker.stored.values()
  assert.deepEqual(Object.fromEntries(entries), {
    [SCOPE]: 'stored, reload',
    [`${SCOPE}icon.svg`]: 'stored, reload',
    [`${SCOPE}assets/index-abc.js`]: 'stored, default',
  })
  assert.deepEqual(worker.log, []) // It waits
  await worker.send('message', { data: 'something else' })
  assert.deepEqual(worker.log, [])
  await worker.send('message', { data: 'take-over' })
  assert.deepEqual(worker.log, ['took over'])
})

test('the files of the app come from the cache, anything else is left alone', async () => {
  const worker = start()
  await worker.send('install')
  assert.equal(await worker.request(SCOPE), 'stored, reload')
  assert.equal(await worker.request(`${SCOPE}?utm=1`), 'stored, reload')
  assert.equal(await worker.request(`${SCOPE}index.html`), 'stored, reload')
  assert.equal(await worker.request(`${SCOPE}assets/index-abc.js`), 'stored, default')
  for (const url of [`${SCOPE}other`, 'https://example.com/', 'https://other.org/piano/icon.svg']) {
    assert.equal(await worker.request(url), undefined, url)
  }
  assert.equal(await worker.request(SCOPE, 'POST'), undefined)

  for (const entries of worker.stored.values()) entries.clear() // The browser needed the space
  assert.equal(await worker.request(SCOPE), 'from the network')
})

test('a new version removes the old one, and nothing of other apps', async () => {
  const old = start()
  await old.send('install')
  old.stored.set('another app', new Map())
  old.stored.set('piano-trainer https://example.com/copy/ 123', new Map())
  const fresh = start(old.stored, fillServiceWorker(template, { ...files, 'index.html': 'new' }))
  await fresh.send('install')
  assert.equal(fresh.stored.size, 4)
  await fresh.send('activate')
  assert.equal(fresh.stored.size, 3)
  assert.ok(fresh.stored.has('another app'))
  assert.equal(await fresh.request(SCOPE), 'stored, reload')
})
