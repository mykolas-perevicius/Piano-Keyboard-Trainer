// Opens the built site from a folder of a web server, takes the server away, and
// brings it back with a new version.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import path from 'node:path'

const FOLDER = '/Piano-Keyboard-Trainer/'
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
}

/** Serves dist from the folder, and as a second version if asked to */
async function serve(port, isNewVersion = false) {
  const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url, 'http://localhost')
    const name = pathname.startsWith(FOLDER) ? pathname.slice(FOLDER.length) || 'index.html' : null
    try {
      let body = await readFile(path.join('dist', name.replaceAll('..', '')))
      if (isNewVersion && name === 'index.html') body = String(body).replace('<title>', '<title>New ')
      if (isNewVersion && name === 'sw.js') body = String(body).replace(/VERSION = "/, 'VERSION = "new-')
      response.writeHead(200, { 'Content-Type': TYPES[path.extname(name)] ?? 'text/plain', 'Cache-Control': 'max-age=600' })
      response.end(body)
    } catch {
      response.writeHead(404).end()
    }
  })
  await new Promise((resolve) => server.listen(port, resolve))
  return () =>
    new Promise((resolve) => {
      server.close(resolve)
      server.closeAllConnections()
    })
}

export async function checkOffline(browser, step) {
  const port = 4175
  const url = `http://localhost:${port}${FOLDER}`
  const context = await browser.newContext()
  context.setDefaultTimeout(5000)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))

  const plays = async () => {
    await page.getByRole('button', { name: 'Enable Sound' }).click()
    await page.keyboard.down('KeyZ')
    await page.locator('[data-midi="48"][aria-pressed="true"]').waitFor()
    await page.keyboard.up('KeyZ')
  }
  const notice = page.getByText('A new version is ready.')
  let stop = await serve(port)

  await step('the app is stored on the first visit', async () => {
    await page.goto(url)
    await page.evaluate(() => caches.open('of another app on this host'))
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)
    assert.equal(scope, url)
    const manifest = await page.locator('link[rel=manifest]').evaluate((link) => link.href)
    assert.equal(manifest, `${url}manifest.webmanifest`)
    const icons = await page.evaluate(async (address) => {
      const { icons, start_url } = await (await fetch(address)).json()
      const loaded = await Promise.all(icons.map(({ src }) => fetch(new URL(src, address)).then(({ ok }) => ok)))
      return { loaded, start: new URL(start_url, address).href }
    }, manifest)
    assert.deepEqual(icons, { loaded: [true, true, true, true], start: url })
  })

  await step('it opens and plays without a connection', async () => {
    await stop()
    await assert.rejects(fetch(url))
    await page.goto(`${url}?from=home#take=AQA8Mg`)
    await page.getByText('Someone sent you a recording').waitFor()
    await plays()
    await page.goto('about:blank')
    await page.goto(`${url}index.html`)
    await plays()
    assert.equal(await notice.count(), 0)
  })

  await step('a new version waits for Update, and then replaces the old one', async () => {
    stop = await serve(port, true)
    await page.goto(url)
    assert.equal(await page.title(), 'Piano Trainer')
    await notice.waitFor({ timeout: 15_000 })
    await plays() // Still the old one, which works on
    await page.getByRole('button', { name: 'Start Practice' }).click()
    await notice.waitFor({ state: 'detached' }) // Not during a lesson
    await page.getByRole('button', { name: 'Stop', exact: true }).click()
    assert.equal(await page.title(), 'Piano Trainer')

    await page.getByRole('button', { name: 'Update', exact: true }).click()
    await page.waitForFunction(() => document.title === 'New Piano Trainer')
    await plays()
    assert.equal(await notice.count(), 0)
    const names = await page.evaluate(() => caches.keys())
    assert.equal(names.length, 2, names.join())
    assert.ok(names.includes('of another app on this host'))
    await stop()
    await page.goto(url)
    assert.equal(await page.title(), 'New Piano Trainer')
  })

  assert.deepEqual(errors, [])
  await context.close()
}
