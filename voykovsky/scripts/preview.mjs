// Quick pictures of a small part of the model, see preview-usage.md: node scripts/preview.mjs --at -58,39 --radius 40 --plan --camera -90,+1.7,60,60,0,45 --out .work/me/shots
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { App } from './app.mjs'
import { buildPreview } from './build-preview.mjs'
import { readPlace } from './read-place.mjs'
import { readPreviewJobs } from './read-preview-jobs.mjs'

/** Pictures until the upscaling and the shadows of the full app have settled */
const settleFrames = 40
const project = fileURLToPath(new URL('..', import.meta.url))
const place = readPlace(project)
const placePublic = join(place.folder, 'public')
const started = performance.now()
const { settings, shots } = readPreviewJobs({ args: process.argv.slice(2), area: readData('area'), signs: readData('signs') })
if (settings.help) {
  process.stdout.write(readFileSync(new URL('preview-usage.md', import.meta.url), 'utf8'))
  process.exit()
}
const out = resolve(settings.out ?? 'preview')
mkdirSync(out, { recursive: true })
const app = new App({ build: await buildPreview(project), more: [placePublic, 'public'], ...(!place.isHome && { withoutData: 'public' }), kind: settings.full ? 'render' : 'preview', isSlowChip: !settings.full && settings.chip === 'slow', keepsShaders: !settings.full && process.env.fresh !== '1' })
const builtAt = performance.now()
let openAt = builtAt
let drawnAt = builtAt
try {
  await app.open()
  openAt = performance.now()
  const draw = settings.full ? drawFull : drawSimple
  await draw()
  drawnAt = performance.now()
} finally {
  await app.close()
}
// Chrome says this about every start on Windows
const problems = [...app.problems].filter((problem) => !problem.includes('powerPreference'))
for (const problem of problems) process.stdout.write(`problem: ${problem}\n`)
process.stdout.write(`${((drawnAt - started) / 1000).toFixed(1)} s to the last picture, of which ${((builtAt - started) / 1000).toFixed(1)} building the code and ${((openAt - builtAt) / 1000).toFixed(1)} waiting for a slot and the browser; ${((performance.now() - drawnAt) / 1000).toFixed(1)} s closing\n`)
if (problems.length > 0) process.exitCode = 1

async function drawSimple() {
  const { page } = app
  await page.goto(address({ file: 'preview.html', query: { circles: findCircles(), ...(settings.trees && { trees: '' }), ...(settings['no-cars'] && { noCars: '' }) } }))
  await waitFor('preview')
  for (const { name, item, view, size } of shots) save(name, Buffer.from((await page.evaluate((shot) => window.preview.draw(shot), item ? { item, size } : { view })).split(',')[1], 'base64'))
  if (settings.stats) process.stdout.write(`${await page.evaluate(measure)}\n`)
}

async function drawFull() {
  const { page } = app
  if (shots.some(({ item }) => item)) throw new Error('--car and --object only exist without --full')
  await page.goto(address({ file: 'index.html', query: { capture: '', preview: findCircles() } }))
  await waitFor('inspect')
  await page.waitForFunction(() => Number(document.body.dataset.seconds) >= 1, null, { timeout: 120000 })
  for (const { name, view } of shots) {
    await page.setViewportSize({ width: view.size[0], height: view.size[1] })
    await page.evaluate(placeCamera, { view, frames: settleFrames })
    save(name, await page.screenshot({ type: 'png' }))
  }
}

function address({ file, query }) {
  const dates = Object.fromEntries(['date', 'hour', 'leaves', 'look', 'weather', 'temperature', 'wind', 'windDirection', 'precipitation', 'snow', 'slush', 'ice', 'frost', 'water', 'mud', 'litter', 'fluff', 'pollen'].filter((name) => settings[name] !== undefined).map((name) => [name, settings[name]]))
  return `http://127.0.0.1:${app.server.address().port}/${file}?${new URLSearchParams({ ...query, ...dates })}`
}

function findCircles() {
  return JSON.stringify(shots.flatMap(({ view }) => (view ? [view.circle] : [])))
}

/** Stops at once when the page fails instead of waiting for the time to run out */
async function waitFor(name) {
  const failed = new Promise((_, reject) => app.page.once('pageerror', reject))
  await Promise.race([app.page.waitForFunction((name) => name in window, name, { timeout: 120000 }), failed])
}

function save(name, picture) {
  const file = join(out, `${name}.png`)
  writeFileSync(file, picture)
  process.stdout.write(`${file}\n`)
}

function readData(name) {
  return JSON.parse(readFileSync(join(placePublic, 'data', `${name}.json`), 'utf8'))
}

/** Runs in the simple page */
function measure() {
  const { renderer } = window.preview
  const marks = performance.getEntriesByType('mark').map(({ name, startTime }) => `${name} ${Math.round(startTime)}`)
  return `${marks.join(', ')}, now ${Math.round(performance.now())} ms; heap ${Math.round(performance.memory.usedJSHeapSize / 1e6)} MB, graphics ${Math.round(renderer.info.memory.total / 1e6)} MB`
}

/** Runs in the full app, whose camera always has perspective: flat views are taken from far enough to show the same width */
async function placeCamera({ view: { place: [x, y, z], isAboveGround, heading, pitch, fov, flat, focus }, frames }) {
  const { camera, walker, heightAt, drawFrame } = window.inspect
  const radians = Math.PI / 180
  const height = isAboveGround ? heightAt({ x, z }) + y : y
  walker.update = () => {}
  // the app picks its own field of view after a change of size
  for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
  camera.rotation.set(pitch * radians, -heading * radians, 0, 'YXZ')
  camera.position.set(x, height, z)
  camera.fov = fov
  if (flat) {
    const distance = flat.height / 2 / Math.tan((fov / 2) * radians)
    const middle = focus ?? [x, heightAt({ x, z }), z]
    camera.position.set(...middle).addScaledVector(camera.getWorldDirection(camera.position.clone()), -distance)
  }
  camera.updateProjectionMatrix()
  // eyes adapt at once
  drawFrame(100)
  for (let i = 0; i < frames; i++) await new Promise(requestAnimationFrame)
}
