import { createReadStream, existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { constants, setPriority, tmpdir } from 'node:os'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { waitForSlot } from './wait-for-slot.mjs'

const project = fileURLToPath(new URL('..', import.meta.url))
/** While this file exists, apps run with few frames per second, so the fans stay quiet; not for measuring speed */
const quietFile = join(project, '.work/quiet')
const quietFrameMs = 250
/** The graphics chip inside the processor needs less power than the separate one */
const quietGpu = ['--force_low_power_gpu', '--use-webgpu-power-preference=force-low-power']
const fastGpu = ['--force_high_performance_gpu']
/** One Chrome profile per slot, shared by all copies of the project, because a profile only serves one Chrome at a time */
const profiles = join(tmpdir(), 'moscow-preview-chrome')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' }

/** The built app in a headless Chrome; always call close() at the end */
export class App {
  problems = new Set()

  /** build is the folder of the built app, relative to the project; files that are not in it come from the folder more, or from the first of several folders that has them; withoutData is one of these whose data belongs to another place. Previews wait in a queue of their own, may run on the slower chip and may keep the compiled shaders for the next start; profile is a folder of the browser for this app alone, which keeps everything like that of a visitor */
  constructor({ build = 'dist', more = build, withoutData, kind = 'render', isSlowChip = false, keepsShaders = false, profile } = {}) {
    this.roots = [build, more].flat().map((folder) => resolve(project, folder))
    this.withoutData = withoutData && resolve(project, withoutData)
    this.kind = kind
    this.isSlowChip = isSlowChip
    this.keepsShaders = keepsShaders || profile !== undefined
    this.profile = profile
  }

  async open() {
    this.isQuiet = existsSync(quietFile)
    // renderAlone=1 in the environment is for measuring speed: no other render runs meanwhile
    this.releaseSlot = await waitForSlot({ kind: this.kind, isAlone: process.env.renderAlone === '1' })
    if (this.isQuiet) setPriority(constants.priority.PRIORITY_LOW)
    this.server = createServer((request, response) => serve({ roots: this.roots, withoutData: this.withoutData, request, response })).listen(0, '127.0.0.1')
    await new Promise((resolve) => this.server.once('listening', resolve))
    const args = ['--enable-unsafe-webgpu', '--enable-gpu', '--use-angle=d3d11', ...(this.isQuiet || this.isSlowChip ? quietGpu : fastGpu)]
    const viewport = { width: 1600, height: 900 }
    this.browser = this.keepsShaders ? await chromium.launchPersistentContext(this.profile ?? join(profiles, String(this.releaseSlot.port)), { channel: 'chrome', args, viewport }) : await chromium.launch({ channel: 'chrome', args })
    this.page = this.keepsShaders ? this.browser.pages()[0] : await this.browser.newPage({ viewport })
    if (this.isQuiet) await this.page.addInitScript(slowFrames, quietFrameMs)
    this.page.on('console', (message) => { if (message.type() !== 'log') this.problems.add(message.text().slice(0, 600)) })
    this.page.on('pageerror', (error) => this.problems.add(String(error.stack).slice(0, 600)))
  }

  /** Resolves to the fps line once the view has run for a few seconds */
  async showView(view) {
    await this.page.goto(`http://127.0.0.1:${this.server.address().port}/?view=${view}&capture${this.query ?? ''}`)
    await this.page.waitForFunction(() => Number(document.body.dataset.seconds) >= 4, null, { timeout: this.isQuiet ? 180000 : 120000 })
    return this.page.textContent('#stats')
  }

  async close() {
    await this.browser?.close()
    this.server?.close()
    this.releaseSlot?.()
  }
}

/** Runs inside the page before the app starts */
function slowFrames(frameMs) {
  window.requestAnimationFrame = (callback) => window.setTimeout(() => callback(performance.now()), frameMs)
  window.cancelAnimationFrame = (id) => window.clearTimeout(id)
}

function serve({ roots, withoutData, request, response }) {
  const path = normalize(new URL(request.url, 'http://x').pathname)
  const name = path.endsWith('\\') || path.endsWith('/') ? join(path, 'index.html') : path
  const isOfPlace = /^[\\/]data[\\/](?!scenes|font-licences)/.test(name)
  const file = roots.filter((root) => !isOfPlace || root !== withoutData).map((root) => ({ root, path: join(root, name) })).find(({ root, path }) => path.startsWith(root) && existsSync(path))?.path
  if (!file) return response.writeHead(404).end()
  // the port changes with every start, so a kept profile would only collect copies
  response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' })
  createReadStream(file).pipe(response)
}
