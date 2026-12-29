// Lets `node --test` load the TypeScript sources as they are written for Vite:
// resolves the `@/` alias and extensionless relative imports to .ts files.
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'

const SRC = new URL('../src/', import.meta.url)

registerHooks({
  resolve(specifier, context, nextResolve) {
    let url = null
    if (specifier.startsWith('@/')) url = new URL(specifier.slice(2), SRC)
    else if (/^\.\.?\//.test(specifier) && context.parentURL) url = new URL(specifier, context.parentURL)

    if (url && !existsSync(fileURLToPath(url))) {
      const ts = new URL(`${url.href}.ts`)
      if (existsSync(fileURLToPath(ts))) return nextResolve(ts.href, context)
    }
    return nextResolve(specifier, context)
  },
})
