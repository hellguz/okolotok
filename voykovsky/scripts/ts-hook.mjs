/** Lets node run the TypeScript of the app: node --import ./tmp/ts-hook.mjs tmp/check.ts */
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { readPlace } from './read-place.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const place = readPlace(root)
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'place-data') return { url: 'place:data', format: 'module', shortCircuit: true }
    if (specifier === 'place-parts') return { url: pathToFileURL(place.parts).href, format: 'module', shortCircuit: true }
    if (specifier.startsWith('@app/')) return { url: new URL(`../src/${specifier.slice(5)}.ts`, import.meta.url).href, format: 'module', shortCircuit: true }
    if (specifier.startsWith('.') && context.parentURL) {
      const url = new URL(`${specifier}.ts`, context.parentURL)
      if (existsSync(fileURLToPath(url))) return { url: url.href, format: 'module', shortCircuit: true }
    }
    return next(specifier, context)
  },
  load(url, context, next) {
    if (url === 'place:data') return { format: 'module', shortCircuit: true, source: `export default ${JSON.stringify(place.data)}` }
    if (!url.endsWith('.ts')) return next(url, context)
    return { format: 'module', shortCircuit: true, source: stripTypeScriptTypes(readFileSync(fileURLToPath(url), 'utf8'), { mode: 'transform' }) }
  },
})
