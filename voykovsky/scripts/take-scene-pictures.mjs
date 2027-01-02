/** Takes the small pictures of the scenes for the settings panel; run after a build: node scripts/take-scene-pictures.mjs [names, separated by commas, or all] [build folder] [folder for the pictures] [width]. Needs Node 23.6 or newer, which reads the list of scenes as it is */
import { mkdirSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { weatherScenes } from '../src/weather/weather-scenes.ts'
import { App } from './app.mjs'

/** Where each effect shows best: number of the view in config.ts, and how far the look is turned from there, in radians (up, left) */
const usual = { view: 4, up: -0.06, left: 0 }
const places = {
  'night-snowfall': { view: 1 },
  'blue-hour': { view: 1 },
  'spring': { view: 3 },
  'summer-noon': { view: 5 },
  'after-rain': { view: 5 },
  'summer-night': { view: 1 },
  'misty-dawn': { view: 2 },
  'golden-autumn': { view: 3 },
  'rainy-night': { view: 1, up: -0.15 },
}
const secondsToSettle = 5

const [chosen = 'all', build = 'dist', folder = 'public/data/scenes', width = '208'] = process.argv.slice(2)
const project = fileURLToPath(new URL('..', import.meta.url))
const names = chosen === 'all' ? Object.keys(weatherScenes) : chosen.split(',')
const app = new App({ build, more: process.env.more })
app.query = '&weather=clear'
try {
  mkdirSync(resolve(project, folder), { recursive: true })
  await app.open()
  const { page } = app
  await app.showView(usual.view)
  for (const name of names) {
    const path = join(resolve(project, folder), `${name}.jpg`)
    await showScene({ page, name })
    await savePicture({ page, path, width: Number(width) })
    console.log(name, `${(statSync(path).size / 1000).toFixed(1)} KB`)
  }
} finally {
  if (app.problems.size) console.log([...app.problems].slice(0, 8).join('\n---\n'))
  await app.close()
}

async function showScene({ page, name }) {
  if (!weatherScenes[name]) throw new Error(`There is no scene ${name}`)
  const place = { ...usual, ...places[name] }
  await page.evaluate(({ scene, place: { view, up, left } }) => {
    const { walker, weather } = window.inspect
    walker.goToView(view - 1)
    const { position, look: [pitch, yaw], isFlying } = walker.place
    walker.goToPlace({ position, look: [pitch + up, yaw + left], isFlying })
    weather.showScene(scene)
  }, { scene: weatherScenes[name], place })
  await waitSeconds({ page, seconds: 1 })
  await page.waitForFunction(() => window.inspect.forest.isSettled, undefined, { timeout: 120000 })
  await page.evaluate(() => window.inspect.weather.settle())
  await waitSeconds({ page, seconds: secondsToSettle })
}

async function waitSeconds({ page, seconds }) {
  const until = await page.evaluate((seconds) => Number(document.body.dataset.seconds) + seconds, seconds)
  await page.waitForFunction((until) => Number(document.body.dataset.seconds) >= until, until, { timeout: 120000 })
}

/** The browser itself makes the picture small, so that no other program is needed */
async function savePicture({ page, path, width }) {
  const { width: full, height } = page.viewportSize()
  const isSmall = width < full
  if (!isSmall) return page.screenshot({ path, type: 'jpeg', quality: 88 })
  const shot = (await page.screenshot({ type: 'png' })).toString('base64')
  const data = await page.evaluate(shrink, { shot, width, cut: { x: (full - height * 1.55) / 2, width: height * 1.55, height } })
  writeFileSync(path, Buffer.from(data, 'base64'))
}

/** Runs inside the page; in halves, because one big step would flicker */
async function shrink({ shot, width, cut }) {
  const picture = new Image()
  picture.src = `data:image/png;base64,${shot}`
  await picture.decode()
  const canvas = new OffscreenCanvas(width, Math.round((width * cut.height) / cut.width))
  const context = canvas.getContext('2d')
  context.imageSmoothingQuality = 'high'
  context.drawImage(picture, cut.x, 0, cut.width, cut.height, 0, 0, canvas.width, canvas.height)
  const file = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.72 })
  return btoa(String.fromCharCode(...new Uint8Array(await file.arrayBuffer())))
}
