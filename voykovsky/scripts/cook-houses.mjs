import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createServer } from 'vite'

/** Writes data/houses.bin and data/house-tops.bin, which only snow needs, into a finished build: the houses as src/cooking/cook-houses.ts works them out. node --max-old-space-size=12000 scripts/cook-houses.mjs <folder of the build>; the place is that of the variable place, see vite.config.js, which calls this */
const folder = process.argv[2]
if (!folder) throw new Error('Which build gets the houses?')
const root = resolve(import.meta.dirname, '..')
const server = await createServer({ root, server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const { cookHouses } = await server.ssrLoadModule('/src/cooking/cook-houses.ts')
const { packTree } = await server.ssrLoadModule('/src/storage/pack-tree.ts')
const area = read('area')
const { walls: signs, fronts, mansards } = read('signs')
const cooked = await cookHouses({ input: { area, signs, fronts, mansards }, tell: (text) => process.stdout.write(`${text}\n`) })
const tops = Object.fromEntries(cooked.shapes.layers.map(({ name, shape }) => [name, shape.tops]))
for (const { shape } of cooked.shapes.layers) shape.tops = new Float32Array(0)
write('houses', cooked)
write('house-tops', tops)
await server.close()
process.exit()

function write(name, tree) {
  const file = packTree(tree)
  writeFileSync(join(folder, `data/${name}.bin`), file)
  process.stdout.write(`${name}.bin: ${(file.length / 1e6).toFixed(1)} MB\n`)
}

function read(name) {
  return JSON.parse(readFileSync(join(folder, 'data', `${name}.json`), 'utf8'))
}
