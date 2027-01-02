/** Writes where the downpipes of all houses throw their water, as [x, height, z, outwards x, outwards z], for scripts/bake-water.py; builds the walls with the code of the app but without a browser. For another place set the environment variable place to its folder. Run: node scripts/find-downpipes.mjs [folder of public/data] [output] */
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'vite'
import { readPlace } from './read-place.mjs'

const project = fileURLToPath(new URL('..', import.meta.url))
const place = readPlace(project)
const [data = join(place.folder, 'public/data'), output = join(place.folder, 'data/reference/downpipes.json')] = process.argv.slice(2)
const folder = join(project, `.downpipes-build-${place.data.name}`)
/** The module whose calls are wanted */
const replaced = {
  'add-downpipe.ts': 'export function addDownpipe({ face, u, bottom, top }) { if (top - bottom >= 2) globalThis.downpipes.push({ spot: face.point(u, bottom, 0.4), out: face.out }) }',
}
/** Lines that change in others: houses of old towns draw their pipes themselves */
const edited = {
  'add-roof-edges.ts': ['    const out = 0.12\n', '    const out = 0.12\n    if (y - ground >= 2) globalThis.downpipes.push({ spot: face.point(u, ground + 0.06, 0.4), out: face.out })\n'],
}

await build({
  root: project, logLevel: 'error', publicDir: false, configFile: false,
  resolve: { alias: { 'place-parts': place.parts, '@app': join(project, 'src') } },
  plugins: [{ name: 'place-data', resolveId: (id) => (id === 'place-data' ? '\0place-data' : undefined), load: (id) => (id === '\0place-data' ? `export default ${JSON.stringify(place.data)}` : undefined) }, { name: 'edit', enforce: 'pre', transform: editModule }, { name: 'replace', enforce: 'pre', load: (id) => Object.entries(replaced).find(([name]) => id.split('?')[0].endsWith(`/${name}`))?.[1] }],
  build: { ssr: true, outDir: folder, emptyOutDir: true, minify: false, rolldownOptions: { input: { houses: join(project, 'src/world/build-houses.ts') }, output: { entryFileNames: '[name].mjs' } } },
})
globalThis.downpipes = []
try {
  const { buildHouses } = await import(pathToFileURL(join(folder, 'houses.mjs')).href)
  const [area, signs] = ['area', 'signs'].map((name) => JSON.parse(readFileSync(join(resolve(data), `${name}.json`), 'utf8')))
  buildHouses({ area, signs: signs.walls, fronts: signs.fronts, mansards: signs.mansards })
} finally { rmSync(folder, { recursive: true, force: true }) }
// a pipe that ends above a shop goes on below it, so only the lowest end at a place counts
const found = globalThis.downpipes.map(({ spot, out }) => ({ spot, out })).filter(({ spot }, _, all) => !all.some((other) => other.spot.y < spot.y - 1 && Math.hypot(other.spot.x - spot.x, other.spot.z - spot.z) < 1.5))
writeFileSync(output, JSON.stringify(found.map(({ spot, out }) => [spot.x, spot.y, spot.z, out.x, out.z].map((value) => Math.round(value * 100) / 100))))
console.log('downpipes:', found.length, 'written to', output)

function editModule(code, id) {
  const edit = Object.entries(edited).find(([name]) => id.split('?')[0].endsWith(`/${name}`))?.[1]
  if (!edit) return undefined
  const plain = code.replaceAll('\r\n', '\n')
  if (!plain.includes(edit[0])) throw new Error(`${id} has changed: "${edit[0].trim()}" is not there any more`)
  return plain.replace(...edit)
}
