import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'

/**
 * Tell the service worker which files the app has, by their path in the build. Its
 * version follows from their contents, so it changes exactly when they do.
 */
export function fillServiceWorker(template: string, files: Record<string, Buffer | string>): string {
  const names = Object.keys(files)
    .filter((name) => name !== 'sw.js' && !name.endsWith('.map'))
    .sort()
  const hash = createHash('sha256').update(template)
  for (const name of names) hash.update(`\0${name}\0`).update(files[name])

  // The page goes by the address of its folder
  const urls = names.map((name) => (name === 'index.html' ? './' : name))
  return template
    .replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 12)))
    .replace("['__FILES__']", JSON.stringify(urls, null, 2))
}

/**
 * Adds the service worker to a build, once all other files are there
 */
export function offline(): Plugin {
  let outDir = ''
  let template = ''
  return {
    name: 'offline',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
      template = readFileSync(path.join(config.root, 'offline', 'sw.js'), 'utf8')
    },
    writeBundle: {
      order: 'post',
      sequential: true,
      handler() {
        const files: Record<string, Buffer> = {}
        for (const name of readdirSync(outDir, { recursive: true, encoding: 'utf8' })) {
          const file = path.join(outDir, name)
          if (statSync(file).isFile()) files[name.split(path.sep).join('/')] = readFileSync(file)
        }
        writeFileSync(path.join(outDir, 'sw.js'), fillServiceWorker(template, files))
      },
    },
  }
}
