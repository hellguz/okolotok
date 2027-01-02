/** Times the start of built apps, visit after visit, in one browser with a profile of its own on the slower chip; run: node scripts/measure-start.mjs <folder that holds the builds> <visits, such as base,base,names:profile> [desktop|phone|mobile]. new@live puts the build new in the folder live before the visit, as a new version of the same page; what follows the colon is profile, calls, picture or list (every file and every texture of the visit, written to .work/list-<device>-<build>.json). A phone visit comes through serve-phone.mjs with its self-signed certificate and as fast as a home Wi-Fi, mobile is a phone on mobile data */
import { spawn } from 'node:child_process'
import { cpSync, createReadStream, existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { App } from './app.mjs'

const project = fileURLToPath(new URL('..', import.meta.url))
const [folder, visits, device = 'desktop'] = process.argv.slice(2)
if (!visits) throw new Error('Pass the folder of the builds and the visits')
const isPhone = device === 'phone' || device === 'mobile'
const root = resolve(project, folder)
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' }
/** Bytes per second and milliseconds of a home Wi-Fi: 80 Mbit/s */
const wifi = { offline: false, downloadThroughput: 10e6, uploadThroughput: 5e6, latency: 8 }
/** The same for a phone on mobile data: 20 Mbit/s */
const mobileData = { offline: false, downloadThroughput: 2.5e6, uploadThroughput: 1e6, latency: 40 }
const longestStart = 280000
/** People and driving cars come after the start; the list waits this long for them */
const laterMs = 45000

const profile = mkdtempSync(join(tmpdir(), 'moscow-start-'))
const app = new App({ isSlowChip: true, profile })
let server
try {
  await app.open()
  app.browser.on('requestfailed', (request) => console.log(`  failed: ${request.url().split('/').pop()} ${request.failure()?.errorText}`))
  const { origin, stop } = isPhone ? await serveLikePhone() : await serveLikeDesktop()
  server = stop
  if (isPhone) await app.page.setViewportSize({ width: 412, height: 860 })
  for (const visit of visits.split(',')) await time({ origin, visit })
} finally {
  if (app.problems.size) console.log([...app.problems].slice(0, 8).join('\n---\n'))
  await app.close()
  server?.()
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 })
}

async function time({ origin, visit }) {
  const [source, extra] = visit.split(':')
  const [name, place] = source.split('@')
  const build = place ?? name
  if (place) {
    rmSync(join(root, place), { recursive: true, force: true })
    cpSync(join(root, name), join(root, place), { recursive: true })
  }
  const { page } = app
  await page.goto('about:blank')
  const session = await app.browser.newCDPSession(page)
  if (isPhone) {
    await session.send('Network.enable')
    await session.send('Network.emulateNetworkConditions', device === 'mobile' ? mobileData : wifi)
  }
  if (extra === 'profile') {
    await session.send('Profiler.enable')
    await session.send('Profiler.setSamplingInterval', { interval: 1000 })
    await session.send('Profiler.start')
  }
  if (extra === 'calls') await page.addInitScript(countCalls)
  if (extra === 'list') await page.addInitScript(listTextures)
  await open({ page, address: `${origin}/${build}/index.html?view=1${isPhone ? '&phone' : '&level=laptop'}` })
  await page.waitForFunction(() => performance.getEntriesByName('six views drawn').length > 0, null, { timeout: longestStart })
  const { marks, files } = await page.evaluate(() => ({
    marks: performance.getEntriesByType('mark').map(({ name, startTime }) => `${name} ${(startTime / 1000).toFixed(2)}`),
    files: performance.getEntriesByType('resource').map(({ name, transferSize, startTime, responseEnd }) => ({ name, transferSize, startTime, responseEnd })),
  }))
  const sent = files.reduce((sum, file) => sum + file.transferSize, 0)
  console.log(`\n${device} ${visit}: ${marks.join(' | ')}\n  ${files.length} files, ${(sent / 1e6).toFixed(1)} MB sent, last at ${(Math.max(...files.map((file) => file.responseEnd)) / 1000).toFixed(2)} s; storage ${await page.evaluate(async () => ((await navigator.storage.estimate()).usage / 1e6).toFixed(1))} MB`)
  if (extra === 'profile') {
    const { profile } = await session.send('Profiler.stop')
    writeFileSync(join(project, `start-${device}-${name}.cpuprofile`), JSON.stringify(profile))
  }
  if (extra === 'calls') console.log(await page.evaluate(() => window.calls.sort((a, b) => a.at - b.at).map(({ name, count, ms, longest, bytes, at }) => `  ${at} s ${name} x${count} ${ms.toFixed(0)} ms, longest ${longest.toFixed(0)}, ${(bytes / 1e6).toFixed(1)} MB`).join('\n')))
  if (extra === 'list') await writeList({ page, name })
  if (extra === 'picture') {
    await page.waitForTimeout(12000)
    await page.screenshot({ path: join(project, `start-${device}-${name}.jpg`), type: 'jpeg', quality: 92 })
  }
  console.log(await page.evaluate(async () => {
    const lines = [`  script ${document.querySelector('script[type=module]').src.split('/').pop()}, address ${isSecureContext ? 'secure' : 'not secure'}, caches ${'caches' in window}`]
    for (const name of await caches.keys()) {
      const keys = await (await caches.open(name)).keys()
      const signs = keys.map(({ url }) => url).filter((url) => url.includes('signs.json')).map((url) => url.split('/').pop())
      lines.push(`  ${name}: ${keys.length} entries ${signs}`)
    }
    lines.push(`  stored ${((await navigator.storage.estimate()).usage / 1e6).toFixed(1)} MB`)
    return lines.join('\n')
  }))
  await session.detach()
}

/** Waits until people and cars have come, then writes what the visit has loaded and what it holds on the chip */
async function writeList({ page, name }) {
  await page.waitForTimeout(laterMs)
  const list = await page.evaluate(() => ({
    marks: Object.fromEntries(performance.getEntriesByType('mark').map(({ name, startTime }) => [name, Math.round(startTime)])),
    files: performance.getEntriesByType('resource').map(({ name, transferSize, encodedBodySize, decodedBodySize, startTime, responseEnd }) => ({ name, transferSize, encodedBodySize, decodedBodySize, startTime: Math.round(startTime), responseEnd: Math.round(responseEnd) })),
    textures: window.textures,
  }))
  mkdirSync(join(project, '.work'), { recursive: true })
  writeFileSync(join(project, `.work/list-${device}-${name}.json`), JSON.stringify(list))
}

/** Runs in the page: every texture made on the chip, with the moment it was made and freed */
function listTextures() {
  window.textures = []
  // a second visit in the same browser brings this script twice
  if (!('GPUDevice' in window) || GPUDevice.prototype.createTexture.isListing) return
  const create = GPUDevice.prototype.createTexture
  const free = GPUTexture.prototype.destroy
  const entries = new WeakMap()
  GPUDevice.prototype.createTexture = function (input) {
    const texture = create.call(this, input)
    const entry = { label: texture.label, format: texture.format, width: texture.width, height: texture.height, layers: texture.depthOrArrayLayers, dimension: texture.dimension, levels: texture.mipLevelCount, samples: texture.sampleCount, usage: texture.usage, made: Math.round(performance.now()), freed: undefined, from: new Error().stack.split('\n').slice(2, 14).map((line) => line.trim().split(' ')[1]).join(' < ') }
    entries.set(texture, entry)
    window.textures.push(entry)
    return texture
  }
  GPUDevice.prototype.createTexture.isListing = true
  GPUTexture.prototype.destroy = function () {
    const entry = entries.get(this)
    if (entry) entry.freed = Math.round(performance.now())
    return free.call(this)
  }
}

/** Runs in the page: what is asked of the graphics chip in each second, and how long the page waits for that */
function countCalls() {
  window.calls = []
  for (const name of ['createBuffer', 'createTexture', 'createShaderModule', 'createRenderPipeline', 'createRenderPipelineAsync', 'createComputePipeline', 'createComputePipelineAsync']) {
    // pages without WebGPU, such as the empty one between two visits
    if (!('GPUDevice' in window)) return
    const work = GPUDevice.prototype[name]
    GPUDevice.prototype[name] = function (...input) {
      const begun = performance.now()
      const result = work.apply(this, input)
      const ms = performance.now() - begun
      const at = Math.floor(begun / 1000)
      let entry = window.calls.find((call) => call.name === name && call.at === at)
      if (!entry) window.calls.push(entry = { name, at, count: 0, ms: 0, longest: 0, bytes: 0 })
      entry.count++
      entry.ms += ms
      entry.longest = Math.max(entry.longest, ms)
      entry.bytes += name === 'createBuffer' ? input[0].size : 0
      return result
    }
  }
}

/** Walks past the warning about the certificate like a visitor does, which keeps the rules of the browser for such pages */
async function open({ page, address }) {
  try {
    await page.goto(address, { waitUntil: 'commit' })
  } catch (error) {
    if (!String(error).includes('ERR_CERT')) throw error
    await page.waitForTimeout(1000)
    await page.keyboard.type('thisisunsafe', { delay: 30 })
    await page.waitForURL(address, { waitUntil: 'commit' })
  }
}

async function serveLikePhone() {
  // one port per render slot, so that measurements of several copies of the project do not meet
  const phonePort = 5443 + (app.releaseSlot.port - 47600)
  const child = spawn(process.execPath, [join(project, 'scripts/serve-phone.mjs'), '127.0.0.1', folder, String(phonePort)], { cwd: project, stdio: ['ignore', 'pipe', 'inherit'] })
  const origin = await new Promise((done, fail) => {
    child.stdout.on('data', (text) => { if (String(text).startsWith('https://')) done(String(text).trim().replace(/\/$/, '')) })
    child.once('exit', () => fail(new Error('serve-phone.mjs has stopped')))
  })
  return { origin, stop: () => child.kill() }
}

/** Files may be kept but are asked for again each time, as small web servers do it */
async function serveLikeDesktop() {
  const server = createServer((request, response) => {
    const file = join(root, decodeURIComponent(new URL(request.url, 'http://x').pathname))
    if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) return response.writeHead(404).end()
    const { size, mtimeMs } = statSync(file)
    const headers = { ETag: `"${size}-${mtimeMs}"`, 'Cache-Control': 'no-cache', 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }
    if (request.headers['if-none-match'] === headers.ETag) return response.writeHead(304, headers).end()
    response.writeHead(200, headers)
    createReadStream(file).pipe(response)
  }).listen(0, '127.0.0.1')
  await new Promise((done) => server.once('listening', done))
  return { origin: `http://127.0.0.1:${server.address().port}`, stop: () => server.close() }
}
