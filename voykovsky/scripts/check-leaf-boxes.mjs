// node scripts/check-leaf-boxes.mjs [--write]: draws the leaf pictures of all species in all seasons and fails if a leaf lies outside its box in src/trees/leaf-boxes.ts, as phones would cut it off; --write corrects the boxes. Run it after every change to a species or to how leaves are drawn
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { parseArgs } from 'node:util'
import { build } from 'vite'
import { App } from './app.mjs'

const { values } = parseArgs({ options: { write: { type: 'boolean' } } })
const project = join(import.meta.dirname, '..')
const list = join(project, 'src/trees/leaf-boxes.ts')
const folder = join(project, '.work/leaf-boxes')
/** Share of the picture added around each measured box */
const margin = 0.012

const written = readBoxes()
const measured = await measure()
const wrong = Object.entries(measured).flatMap(([name, kinds]) => Object.entries(kinds).filter(([kind, box]) => !holds({ outer: written[name]?.[kind], box })).map(([kind]) => `${name} ${kind}`))
if (wrong.length === 0) console.log('All leaves lie inside their boxes')
else if (values.write) writeBoxes()
else throw new Error(`Leaves lie outside their boxes, run again with --write: ${wrong.join(', ')}`)

async function measure() {
  await build({
    root: project,
    configFile: false,
    logLevel: 'error',
    plugins: [{ name: 'place-data', resolveId: (id) => (id === 'place-data' ? '\0place-data' : undefined), load: (id) => (id === '\0place-data' ? 'export default {}' : undefined) }],
    build: { outDir: folder, emptyOutDir: true, copyPublicDir: false, target: 'esnext', lib: { entry: join(import.meta.dirname, 'leaf-boxes-page.ts'), formats: ['es'], fileName: () => 'page.js' } },
  })
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'index.html'), '<!doctype html><script type="module" src="page.js"></script>')
  // the page only draws small pictures, so it needs no slot of a render
  const app = new App({ build: relative(project, folder), kind: 'preview' })
  try {
    await app.open()
    await app.page.goto(`http://127.0.0.1:${app.server.address().port}/`)
    await app.page.waitForFunction(() => 'measureLeafBoxes' in window)
    return await app.page.evaluate(() => window.measureLeafBoxes())
  } finally {
    await app.close()
  }
}

function readBoxes() {
  const lines = readFileSync(list, 'utf8').matchAll(/^ {2}'?([\w-]+)'?: \{ spray: (\[.*?\]), clump: (\[.*?\]) \},$/gm)
  return Object.fromEntries([...lines].map(([, name, spray, clump]) => [name, { spray: JSON.parse(spray), clump: JSON.parse(clump) }]))
}

function holds({ outer, box }) {
  return outer !== undefined && outer[0] <= box[0] && outer[1] <= box[1] && outer[2] >= box[2] && outer[3] >= box[3]
}

/** Boxes that hold all their leaves stay as they are */
function writeBoxes() {
  const lines = Object.entries(measured).map(([name, { spray, clump }]) => {
    const key = /^\w+$/.test(name) ? name : `'${name}'`
    return `  ${key}: { spray: [${choose({ outer: written[name]?.spray, box: spray }).join(', ')}], clump: [${choose({ outer: written[name]?.clump, box: clump }).join(', ')}] },`
  })
  const text = readFileSync(list, 'utf8')
  const start = text.indexOf('= {\n') + 4
  writeFileSync(list, `${text.slice(0, start)}${lines.join('\n')}\n}\n`)
  console.log(`Corrected: ${wrong.join(', ')}`)
}

function choose({ outer, box }) {
  if (holds({ outer, box })) return outer
  const [left, top, right, bottom] = box
  return [Math.max(left - margin, 0), Math.max(top - margin, 0), Math.min(right + margin, 1), Math.min(bottom + margin, 1)].map((value) => Math.round(value * 1000) / 1000)
}
