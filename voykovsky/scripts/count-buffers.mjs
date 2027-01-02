/** Lists what built apps keep in buffers, per mesh and attribute, with the marks of the start, the memory of the page and pictures of some viewpoints; run: node scripts/count-buffers.mjs <folder of builds> <build,build> <output folder> [query such as &phone] [views such as 1,4] [second folder of builds] */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { App } from './app.mjs'

const [folder, builds, out, query = '', views = '1', more = folder] = process.argv.slice(2)
if (!out) throw new Error('Pass the folder of the builds, the builds and the folder for the results')
mkdirSync(resolve(out), { recursive: true })
const tag = query.replace(/[^a-z0-9]/gi, '') || 'desktop'
const app = new App({ build: folder, more, isSlowChip: true })
try {
  await app.open()
  if (query.includes('phone')) await app.page.setViewportSize({ width: 412, height: 860 })
  await app.page.addInitScript(countBuffers)
  for (const build of builds.split(',')) await look(build)
} finally {
  await app.close()
}

async function look(build) {
  const { page } = app
  app.problems.clear()
  await page.goto('about:blank')
  await page.goto(`http://127.0.0.1:${app.server.address().port}/${build}/?view=${views.split(',')[0]}&capture${query}`)
  await page.waitForFunction(() => Number(document.body.dataset.seconds) >= 4, null, { timeout: 280000 })
  const session = await app.browser.newCDPSession ? await app.browser.newCDPSession(page) : await page.context().newCDPSession(page)
  for (const [i, view] of views.split(',').entries()) {
    if (i > 0) {
      await page.evaluate((index) => window.inspect.walker.goToView(index - 1), Number(view))
      await page.waitForTimeout(5000)
    }
    await page.screenshot({ path: join(resolve(out), `${build}-${tag}-view${view}.png`) })
  }
  const found = await page.evaluate(readScene)
  await session.send('HeapProfiler.collectGarbage')
  const heap = await session.send('Runtime.getHeapUsage')
  await session.detach()
  const lines = [`${build} ${tag}: ${await page.textContent('#stats')}`, `marks: ${found.marks.join(' | ')}`, `page memory MB: heap ${(heap.usedSize / 1e6).toFixed(0)}, lists of numbers ${((heap.backingStorageSize ?? 0) / 1e6).toFixed(0)}`, `made on the chip: ${JSON.stringify(found.made)}`, `held by meshes MB: sent ${found.sent.toFixed(1)}, not sent ${found.unsent.toFixed(1)}`, ...found.rows, ...[...app.problems].slice(0, 6)]
  writeFileSync(join(resolve(out), `${build}-${tag}.txt`), lines.join('\n'))
  console.log(lines.slice(0, 5).join('\n'))
}

/** Runs in the page before the app */
function countBuffers() {
  window.made = { count: 0, MB: 0, byUse: {} }
  if (!('GPUDevice' in window)) return
  const work = GPUDevice.prototype.createBuffer
  GPUDevice.prototype.createBuffer = function (input) {
    const { made } = window
    made.count++
    made.MB += input.size / 1e6
    const use = input.usage & 32 ? 'vertex' : input.usage & 16 ? 'index' : input.usage & 64 ? 'uniform' : input.usage & 128 ? 'storage' : 'other'
    made.byUse[use] = (made.byUse[use] ?? 0) + input.size / 1e6
    return work.call(this, input)
  }
}

/** Runs in the page: every list of numbers once, under the first mesh that shows it, with the bytes on the chip (sizes padded as three.js does) */
function readScene() {
  const { scene, renderer } = window.inspect
  const seen = new Set()
  const rows = {}
  let [sent, unsent] = [0, 0]
  const visit = (object, top) => {
    const { geometry } = object
    if (geometry?.attributes) {
      const list = Object.entries(geometry.attributes)
      if (geometry.index) list.push(['index', geometry.index])
      for (const [name, attribute] of list) {
        const held = attribute.data ?? attribute
        if (seen.has(held) || !held.array) continue
        seen.add(held)
        const chip = renderer.backend.has(held) ? renderer.backend.get(held).buffer : undefined
        const bytes = chip ? chip.size : held.array.byteLength
        if (chip) sent += bytes / 1e6
        else unsent += bytes / 1e6
        const key = `${top}/${object.name || object.material?.name || object.type}/${name}:${held.array.constructor.name.replace('Array', '')}x${attribute.data ? held.stride : attribute.itemSize}${chip ? '' : ' NOT SENT'}`
        rows[key] ??= { chip: 0, page: 0 }
        rows[key].chip += chip ? bytes : 0
        rows[key].page += held.array.byteLength
      }
    }
    for (const child of object.children) visit(child, top)
  }
  for (const child of scene.children) visit(child, child.name || child.constructor.name)
  return {
    made: window.made, sent, unsent,
    marks: performance.getEntriesByType('mark').map(({ name, startTime }) => `${name} ${(startTime / 1000).toFixed(2)}`),
    rows: Object.entries(rows).sort((a, b) => b[1].chip + b[1].page - a[1].chip - a[1].page).map(([key, { chip, page }]) => `${(chip / 1e6).toFixed(2)} chip ${(page / 1e6).toFixed(2)} page  ${key}`),
  }
}
