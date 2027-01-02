/** Hold the model against photos whose cameras match-cameras.py has solved: photo | model | both at 50 % with the outlines of the model.
 * Run: node scripts/overlay-photo.mjs --views zoi-4k3-corner --out <folder> [--build dist] [--hide trees,cars] [--parts]
 * The photo is straightened with the lens of the solved camera. --parts also saves the three pictures one by one, uncropped.
 * `weather` of a view holds settings of the environment, with the date of the photo. */
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { App } from './app.mjs'

const { values: { build, views: names, hide, out, parts, size } } = parseArgs({ options: { build: { type: 'string', default: 'dist' }, views: { type: 'string' }, hide: { type: 'string', default: '' }, out: { type: 'string' }, parts: { type: 'boolean', default: false }, size: { type: 'string', default: '1200' } } })
if (!names || !out) throw new Error('Pass --views and --out')
const experiment = fileURLToPath(new URL('..', import.meta.url))
const hidden = hide.split(',').filter(Boolean)
const width = Number(size)
/** Seconds the exposure and the tree detail get to settle after the camera has moved */
const settleSeconds = 4

const { views } = JSON.parse(await readFile(join(experiment, 'data/reference/comparison-views.json'), 'utf8'))
const chosen = names.split(',').map(findView)
const app = new App({ build })
try {
  await mkdir(resolve(out), { recursive: true })
  await app.open()
  await app.showView(1)
  const studio = await app.browser.newPage()
  for (const view of chosen) {
    const file = await readFile(findPhoto(view.photo))
    const model = await renderModel(view)
    const pictures = await studio.evaluate(drawOverlay, { view, photo: `data:image/jpeg;base64,${file.toString('base64')}`, model: `data:image/png;base64,${model.toString('base64')}` })
    await writeFile(join(resolve(out), `${view.name}.jpg`), Buffer.from(pictures.sheet, 'base64'))
    if (parts) for (const part of ['photo', 'model', 'overlay']) await writeFile(join(resolve(out), `${view.name}-${part}.jpg`), Buffer.from(pictures[part], 'base64'))
    console.log(view.name)
  }
} finally {
  if (app.problems.size) console.log([...app.problems].slice(0, 8).join('\n---\n'))
  await app.close()
}

function findView(name) {
  const view = views.find((candidate) => candidate.name === name)
  if (!view?.camera.lens) throw new Error(`There is no view ${name} with a solved camera in comparison-views.json`)
  return view
}

/** Photos fetched for the shop signs lie in data/photos */
function findPhoto({ source, id }) {
  const paths = [join(experiment, 'data/raw/street', source, `${id}.jpg`), join(experiment, 'data/photos', `${id}.jpg`)]
  const path = paths.find((candidate) => existsSync(candidate))
  if (!path) throw new Error(`Photo ${id} is missing, run scripts/fetch-sign-photos.mjs`)
  return path
}

async function renderModel({ camera, photo, weather, hide: own = [] }) {
  await app.page.setViewportSize({ width, height: Math.round(width / photo.aspect) })
  // the app sets its own field of view on resize, so let that happen before the camera is placed
  await app.page.waitForTimeout(1500)
  if (weather) {
    await app.page.evaluate((settings) => window.inspect.environment.change(settings), weather)
    await app.page.waitForTimeout(500)
    await app.page.waitForFunction(() => window.inspect.forest.isSettled, null, { timeout: 60000 })
  }
  const until = await app.page.evaluate(placeCamera, { pose: camera, wait: settleSeconds, hidden: [...hidden, ...own] })
  await app.page.waitForFunction((seconds) => Number(document.body.dataset.seconds) >= seconds, until, { timeout: 60000 })
  return app.page.screenshot({ type: 'png' })
}

/** Runs in the app */
function placeCamera({ pose, wait, hidden }) {
  const { camera, walker, heightAt, trees, cars } = window.inspect
  const radians = Math.PI / 180
  trees.visible = !hidden.includes('trees')
  cars.visible = !hidden.includes('cars')
  walker.update = () => {}
  camera.position.set(pose.x, heightAt({ x: pose.x, z: pose.z }) + pose.height, pose.z)
  camera.rotation.set(pose.pitch * radians, -pose.heading * radians, pose.roll * radians, 'YXZ')
  camera.fov = pose.fov
  camera.updateProjectionMatrix()
  return Number(document.body.dataset.seconds) + wait
}

/** Runs in an empty page; resolves to base64 JPEGs */
async function drawOverlay({ view, photo, model }) {
  const [real, render] = await Promise.all([photo, model].map(async (source) => {
    const image = new Image()
    image.src = source
    await image.decode()
    return image
  }))
  const [wide, high] = [render.width, render.height]
  const straight = straighten()
  const flat = makeCanvas(wide, high)
  flat.drawImage(render, 0, 0)
  const both = makeCanvas(wide, high)
  both.drawImage(straight.canvas, 0, 0)
  both.globalAlpha = 0.5
  both.drawImage(render, 0, 0)
  both.globalAlpha = 1
  both.drawImage(outlines(flat).canvas, 0, 0)

  const [bar, gap] = [54, 6]
  const shown = Math.round(high * (view.keepTop ?? 1))
  const sheet = makeCanvas(wide * 3 + gap * 2, shown + bar)
  sheet.fillStyle = '#15171a'
  sheet.fillRect(0, 0, sheet.canvas.width, sheet.canvas.height)
  const { photo: { author, source, id, licence, date } } = view
  const titles = [`Photo ${String(date).slice(0, 4)} © ${author}, ${source} ${id}, ${licence}, cropped, straightened`, 'Model from the solved camera', 'Both at 50 %, magenta: outlines of the model']
  ;[straight, flat, both].forEach(({ canvas }, i) => {
    const left = i * (wide + gap)
    sheet.drawImage(canvas, 0, 0, wide, shown, left, bar, wide, shown)
    sheet.fillStyle = '#f1f1ee'
    sheet.font = '24px Segoe UI, sans-serif'
    sheet.fillText(titles[i], left + 14, 36, wide - 28)
  })
  return Object.fromEntries(Object.entries({ sheet, photo: straight, model: flat, overlay: both }).map(([name, { canvas }]) => [name, canvas.toDataURL('image/jpeg', 0.92).split(',')[1]]))

  function makeCanvas(width, height) {
    const canvas = document.createElement('canvas')
    Object.assign(canvas, { width, height })
    return canvas.getContext('2d', { willReadFrequently: true })
  }

  /** Takes the bend of the lens out, so that straight walls are straight like in the model */
  function straighten() {
    const { lens: [focal, k1, k2], fov, type } = view.camera
    const from = makeCanvas(real.width, real.height)
    from.drawImage(real, 0, 0)
    const source = from.getImageData(0, 0, real.width, real.height).data
    const target = makeCanvas(wide, high)
    const picture = target.createImageData(wide, high)
    const reach = Math.tan((fov * Math.PI) / 360) * 2
    const longest = Math.max(real.width, real.height)
    for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) {
      const [a, b] = [((x + 0.5 - wide / 2) / high) * reach, ((y + 0.5 - high / 2) / high) * reach]
      const slope = Math.hypot(a, b)
      // a fisheye lens spreads angles evenly, not slopes
      const [reached, scale] = type === 'fisheye' && slope > 0 ? [Math.atan(slope), Math.atan(slope) / slope] : [slope, 1]
      const r = reached * reached
      const bend = (1 + k1 * r + k2 * r * r) * scale * focal * longest
      const [u, v] = [a * bend + real.width / 2 - 0.5, b * bend + real.height / 2 - 0.5]
      const [column, row] = [Math.floor(u), Math.floor(v)]
      if (column < 0 || row < 0 || column >= real.width - 1 || row >= real.height - 1) continue
      const [s, t] = [u - column, v - row]
      for (let c = 0; c < 4; c++) {
        const at = (row * real.width + column) * 4 + c
        const below = at + real.width * 4
        picture.data[(y * wide + x) * 4 + c] = (source[at] * (1 - s) + source[at + 4] * s) * (1 - t) + (source[below] * (1 - s) + source[below + 4] * s) * t
      }
    }
    target.putImageData(picture, 0, 0)
    return target
  }

  function outlines(context) {
    const { data } = context.getImageData(0, 0, wide, high)
    const light = new Float32Array(wide * high)
    for (let i = 0; i < light.length; i++) light[i] = data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11
    const target = makeCanvas(wide, high)
    const picture = target.createImageData(wide, high)
    for (let y = 1; y < high - 1; y++) for (let x = 1; x < wide - 1; x++) {
      const i = y * wide + x
      const across = light[i + 1 - wide] + 2 * light[i + 1] + light[i + 1 + wide] - light[i - 1 - wide] - 2 * light[i - 1] - light[i - 1 + wide]
      const down = light[i + wide - 1] + 2 * light[i + wide] + light[i + wide + 1] - light[i - wide - 1] - 2 * light[i - wide] - light[i - wide + 1]
      const strength = Math.hypot(across, down)
      if (strength > 110) picture.data.set([255, 0, 200, Math.min(strength, 230)], i * 4)
    }
    target.putImageData(picture, 0, 0)
    return target
  }
}
