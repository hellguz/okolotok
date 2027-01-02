/** Looks at built places in one browser: pictures of views in some scenes, a walk with a real key press, and a visit as anybody makes it; run: node scripts/check-place.mjs <folder above the builds> <folder for pictures> <build:view,view:scene,scene> ... Every build that is visited too has a + behind its name */
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { weatherScenes } from '../src/weather/weather-scenes.ts'
import { App } from './app.mjs'

const [above, folder, ...jobs] = process.argv.slice(2)
if (jobs.length === 0) throw new Error('Name at least one build')

const app = new App({ build: resolve(above) })
let failures = 0
try {
  mkdirSync(folder, { recursive: true })
  await app.open()
  for (const job of jobs) await lookAt(job)
} finally {
  await app.close()
}
process.exitCode = failures ? 1 : 0

async function lookAt(job) {
  const [text, views, scenes] = job.split(':')
  const isVisited = text.endsWith('+')
  const build = isVisited ? text.slice(0, -1) : text
  const { page } = app
  app.problems.clear()
  await page.goto(`${address(build)}?view=1&capture&weather=clear&date=2026-07-15`)
  await waitSeconds(4)
  for (const scene of scenes.split(',')) {
    await page.evaluate((scene) => window.inspect.weather.showScene(scene), findScene(scene))
    for (const view of views.split(',')) {
      await page.evaluate((view) => window.inspect.walker.goToView(view - 1), Number(view))
      await waitSeconds(1)
      await page.waitForFunction(() => window.inspect.forest.isSettled, undefined, { timeout: 120000 })
      await page.evaluate(() => window.inspect.weather.settle())
      await waitSeconds(3)
      await page.screenshot({ path: join(folder, `${build.replaceAll('/', '-')}-${scene}-${view}.png`) })
    }
  }
  if (isVisited) {
    report(`${build}: walks`, await walk())
    await visit(build)
  }
  report(`${build}: ${await page.textContent('#stats')}; problems: ${[...app.problems].join('\n---\n') || 'none'}`, app.problems.size === 0)
}

async function walk() {
  const { page } = app
  await page.evaluate(() => window.inspect.walker.goToView(0))
  const before = await findPosition()
  await page.keyboard.down('KeyW')
  await waitSeconds(3)
  await page.keyboard.up('KeyW')
  const after = await findPosition()
  return Math.hypot(after[0] - before[0], after[2] - before[2]) > 1
}

function findPosition() {
  return app.page.evaluate(() => window.inspect.camera.position.toArray())
}

/** Without capture: the plate of the loading screen, the panel and the time of now */
async function visit(build) {
  const { page } = app
  await page.goto(address(build))
  await page.waitForTimeout(1200)
  await page.screenshot({ path: join(folder, `${build}-loading.png`) })
  await waitSeconds(6)
  await page.screenshot({ path: join(folder, `${build}-visit.png`) })
  console.log(build, 'title:', await page.title(), '; keeps:', await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)].join(', ')))
}

function address(build) {
  return `http://127.0.0.1:${app.server.address().port}/${build}/`
}

function findScene(name) {
  if (!weatherScenes[name]) throw new Error(`There is no scene ${name}`)
  return weatherScenes[name]
}

async function waitSeconds(seconds) {
  const until = await app.page.evaluate((seconds) => Number(document.body.dataset.seconds ?? 0) + seconds, seconds)
  await app.page.waitForFunction((until) => Number(document.body.dataset.seconds) >= until, until, { timeout: 180000 })
}

function report(text, isGood) {
  if (!isGood) failures++
  console.log(isGood ? 'ok  ' : 'FAIL', text)
}
