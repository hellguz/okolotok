/** Render the model from the cameras of real photos and save photo | model sheets into pictures/<number>-<run>.
 * Run: node scripts/compare-with-photos.mjs <run> [--build dist] [--views avenue-8k2-june,park-fence] [--hide trees,cars] [--season] [--overlay]
 * --season gives the model the date and hour of the photo and the weather of the view (cloudCover, cloudDensity, as far as given), and --overlay adds a sheet with both pictures in one.
 * Hiding trees or parked cars uncovers the buildings behind them; some views always hide what the camera would stand in. */
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { App } from './app.mjs'
import { createPictureFolder } from './create-picture-folder.mjs'

const { values: { build, views: names, hide, season, overlay }, positionals: [run] } = parseArgs({ allowPositionals: true, options: { build: { type: 'string', default: 'dist' }, views: { type: 'string' }, hide: { type: 'string', default: '' }, season: { type: 'boolean', default: false }, overlay: { type: 'boolean', default: false } } })
if (!run) throw new Error('Pass a name for this run')
const experiment = fileURLToPath(new URL('..', import.meta.url))

const hidden = hide.split(',').filter(Boolean)
if (hidden.some((kind) => kind !== 'trees' && kind !== 'cars')) throw new Error('Only trees and cars can be hidden')
/** Newest downloads first, they are often larger */
const photoFolders = ['data/raw/street', 'data/raw/street/older']
const pageWidth = 1200
/** Seconds the exposure and the tree detail get to settle after the camera has moved */
const settleSeconds = 3

const { views } = JSON.parse(await readFile(join(experiment, 'data/reference/comparison-views.json'), 'utf8'))
const chosen = names ? names.split(',').map((name) => findView(name)) : views
const photos = new Map(chosen.map((view) => [view, findPhoto(view.photo)]))

const app = new App({ build })
try {
  await app.open()
  await app.showView(1)
  const studio = await app.browser.newPage()
  const folder = await createPictureFolder(run)
  for (const view of chosen) {
    const photo = `data:image/jpeg;base64,${(await readFile(photos.get(view))).toString('base64')}`
    const model = `data:image/png;base64,${(await renderModel(view)).toString('base64')}`
    for (const isOverlay of overlay ? [false, true] : [false]) {
      const sheet = await studio.evaluate(drawSheet, { view, photo, model, run, isOverlay })
      await writeFile(join(folder, `${view.name}${isOverlay ? '-overlay' : ''}.jpg`), Buffer.from(sheet, 'base64'))
    }
    console.log(view.name)
  }
} finally {
  if (app.problems.size) console.log([...app.problems].slice(0, 8).join('\n---\n'))
  await app.close()
}

function findView(name) {
  const view = views.find((candidate) => candidate.name === name)
  if (!view) throw new Error(`There is no view ${name} in comparison-views.json`)
  return view
}

function findPhoto({ source, id }) {
  const paths = [join(experiment, photoFolders[0], source, `${id}.jpg`), join(experiment, photoFolders[1], `${id}.jpg`), join(experiment, 'data/photos', `${id}.jpg`)]
  const path = paths.find((candidate) => existsSync(candidate))
  if (!path) throw new Error(`Photo ${id} is missing, run scripts/fetch-street-level.mjs`)
  return path
}

async function renderModel({ camera, photo, weather = {}, hide = [] }) {
  await app.page.setViewportSize({ width: pageWidth, height: Math.round(pageWidth / photo.aspect) })
  // The app sets its own field of view on resize, so let that happen before the camera is placed
  await app.page.waitForTimeout(1500)
  if (season) {
    if (photo.hour === undefined) throw new Error(`Photo ${photo.id} has no hour in comparison-views.json`)
    const [, month, day] = photo.date.split('-').map(Number)
    await app.page.evaluate((settings) => window.inspect.environment.change(settings), { month, day, hour: photo.hour, ...weather })
    await app.page.waitForTimeout(500)
    await app.page.waitForFunction(() => window.inspect.forest.isSettled, null, { timeout: 60000 })
  }
  const until = await app.page.evaluate(placeCamera, { pose: camera, wait: settleSeconds, hidden: [...hidden, ...hide] })
  await app.page.waitForFunction((seconds) => Number(document.body.dataset.seconds) >= seconds, until, { timeout: 60000 })
  return app.page.screenshot({ type: 'png' })
}

/** Runs in the app, through the `inspect` object it offers in capture mode */
function placeCamera({ pose, wait, hidden }) {
  const { camera, walker, heightAt } = window.inspect
  const ground = heightAt({ x: pose.x, z: pose.z })
  const radians = Math.PI / 180
  for (const kind of ['trees', 'cars']) window.inspect[kind].visible = !hidden.includes(kind)
  // the walker would pull the camera back to eye height and out of walls
  walker.update = () => {}
  camera.position.set(pose.x, ground + pose.height, pose.z)
  camera.rotation.set(pose.pitch * radians, -pose.heading * radians, pose.roll * radians, 'YXZ')
  camera.fov = pose.fov
  camera.updateProjectionMatrix()
  return Number(document.body.dataset.seconds) + wait
}

/** Runs in an empty page; resolves to the sheet as base64 JPEG */
async function drawSheet({ view, photo, model, run, isOverlay }) {
  const [real, render] = await Promise.all([photo, model].map(async (source) => {
    const image = new Image()
    image.src = source
    await image.decode()
    return image
  }))
  const [width, height] = [render.width, render.height]
  const shown = Math.round(height * (view.keepTop ?? 1))
  const frame = makeCanvas(width, height)
  if (view.panorama) frame.putImageData(levelPanorama(), 0, 0)
  else frame.drawImage(real, 0, 0, width, height)
  for (const [left, top, wide, high] of view.blur ?? []) {
    const box = [left * width, top * height, wide * width, high * height]
    const small = makeCanvas(3, 3)
    small.drawImage(frame.canvas, ...box, 0, 0, 3, 3)
    frame.drawImage(small.canvas, 0, 0, 3, 3, ...box)
  }

  const [gap, bar] = [8, 58]
  const sheet = makeCanvas(width * 2 + gap, shown + bar)
  sheet.fillStyle = '#16181b'
  sheet.fillRect(0, 0, sheet.canvas.width, sheet.canvas.height)
  sheet.drawImage(frame.canvas, 0, 0, width, shown, 0, 0, width, shown)
  sheet.drawImage(render, 0, 0, width, shown, width + gap, 0, width, shown)
  if (isOverlay) {
    sheet.globalAlpha = 0.5
    sheet.drawImage(render, 0, 0, width, shown, 0, 0, width, shown)
    sheet.globalAlpha = 1
  }
  const { author, licence, date, id } = view.photo
  write(`Photo ${date} · ${view.shows}`, 12, 23, '600 17px Arial', '#fff')
  write(`© ${author}, Mapillary ${id}, ${licence}, ${view.panorama ? 'levelled from a panorama, ' : ''}cropped · alignment ${view.alignment.quality}`, 12, 46, '15px Arial', '#b9bec5')
  write(`Model · ${run}`, width + gap + 12, 23, '600 17px Arial', '#fff')
  write(`${view.name} · x ${view.camera.x} z ${view.camera.z} · heading ${view.camera.heading}°`, width + gap + 12, 46, '15px Arial', '#b9bec5')
  return sheet.canvas.toDataURL('image/jpeg', 0.9).split(',')[1]

  function write(text, x, y, font, colour) {
    sheet.font = font
    sheet.fillStyle = colour
    sheet.fillText(text, x, shown + y, width - 24)
  }

  function makeCanvas(wide, high) {
    const canvas = document.createElement('canvas')
    canvas.width = wide
    canvas.height = high
    return canvas.getContext('2d', { willReadFrequently: true })
  }

  /** Right, up and forward of a camera turned by degrees */
  function axes({ heading, pitch, roll }) {
    const [y, p, r] = [heading, pitch, roll].map((angle) => (angle * Math.PI) / 180)
    const forward = [Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)]
    const side = [Math.cos(y), 0, Math.sin(y)]
    const above = [-Math.sin(y) * Math.sin(p), Math.cos(p), Math.cos(y) * Math.sin(p)]
    return [side.map((s, i) => Math.cos(r) * s + Math.sin(r) * above[i]), above.map((a, i) => Math.cos(r) * a - Math.sin(r) * side[i]), forward]
  }

  function levelPanorama() {
    const source = makeCanvas(real.width, real.height)
    source.drawImage(real, 0, 0)
    const { data: from } = source.getImageData(0, 0, real.width, real.height)
    const picture = new ImageData(width, height)
    const [right, up, forward] = axes(view.camera)
    const [panoRight, panoUp, panoForward] = axes(view.panorama)
    const focal = height / 2 / Math.tan((view.camera.fov * Math.PI) / 360)
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const ray = forward.map((f, i) => f * focal + right[i] * (x + 0.5 - width / 2) + up[i] * (height / 2 - y - 0.5))
        const longitude = Math.atan2(dot(ray, panoRight), dot(ray, panoForward))
        const latitude = Math.asin(dot(ray, panoUp) / Math.hypot(...ray))
        const u = (longitude / (2 * Math.PI) + 0.5) * real.width - 0.5
        const v = Math.min(Math.max((0.5 - latitude / Math.PI) * real.height - 0.5, 0), real.height - 1.001)
        const [column, row] = [Math.floor(u), Math.floor(v)]
        for (let channel = 0; channel < 4; channel++) {
          const pick = (c, r) => from[(r * real.width + ((c + real.width) % real.width)) * 4 + channel]
          const [s, t] = [u - column, v - row]
          picture.data[(y * width + x) * 4 + channel] = (pick(column, row) * (1 - s) + pick(column + 1, row) * s) * (1 - t) + (pick(column, row + 1) * (1 - s) + pick(column + 1, row + 1) * s) * t
        }
      }
    }
    return picture
  }
}
