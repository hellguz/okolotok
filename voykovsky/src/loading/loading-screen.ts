import { siteFiles } from '../storage/site-files'
import { loadingSteps, type LoadingStep } from './loading-steps'
import type { FromWorker, ScreenSize, ToWorker } from './messages'
import { keepStepSeconds, readStepSeconds } from './step-seconds'
import { localItems } from '../storage/place-items'

/** Scripts take their pictures and times without it, unless the address has ?plate */
const quietParams = ['capture', 'measure', 'preview']
/** Sharper is not seen on a moving plate, and the graphics chip has the area to prepare */
const mostPixels = 1.5
/** Milliseconds: between two looks at the files, the fade of index.html, and until the worker is ended even if it does not answer */
const [lookEvery, fade, patience] = [200, 500, 300]

/** The page's side of the loading screen: a model of the district that a worker builds up with the steps of the start. Whatever fails in here, the start goes on */
class LoadingScreen {
  private root: HTMLElement | null = null
  private title: HTMLElement | null = null
  private worker: Worker | undefined
  private seconds: number[] = []
  private index = 0
  private begunAt = 0
  private taken: number[] = []
  private counting = 0
  private lastX: number | undefined
  private wasHidden = document.visibilityState === 'hidden'
  private resizing: ResizeObserver | undefined

  start() {
    this.attempt(() => {
      this.root = document.querySelector('#loading')
      this.title = document.querySelector('#loading h1')
      const params = new URLSearchParams(location.search)
      if (!params.has('plate') && quietParams.some((name) => params.has(name))) return this.remove()
      this.seconds = readStepSeconds()
      document.addEventListener('visibilitychange', () => { this.wasHidden = true }, { once: true })
      this.counting = window.setInterval(() => this.countFiles(), lookEvery)
      this.openWorker()
    })
  }

  begin(step: LoadingStep) {
    this.attempt(() => {
      const index = loadingSteps.findIndex(({ name }) => name === step)
      if (!this.root || index <= this.index) return
      window.clearInterval(this.counting)
      this.closeStep()
      this.index = index
      this.send({ kind: 'step', index, at: performance.timeOrigin + this.begunAt })
      if (this.title) this.title.textContent = loadingSteps[index].title
      this.showPlainLine('')
    })
  }

  /** What the step is busy with, on phones that go piece by piece */
  tell(text: string) {
    this.attempt(() => {
      if (!this.root) return
      this.send({ kind: 'detail', text })
      this.showPlainLine(`Working on: ${text}`)
    })
  }

  /** Call it when the area runs: the screen fades as soon as a picture is there, and input goes through at once */
  finish() {
    this.attempt(() => {
      if (!this.root) return
      this.closeStep()
      if (!this.wasHidden) keepStepSeconds(this.taken)
      this.send({ kind: 'finish' })
      this.root.classList.add('leaving')
      // hidden pages get no frames, and nobody sees the fade there
      requestAnimationFrame(() => setTimeout(() => this.root?.classList.add('gone')))
      setTimeout(() => this.send({ kind: 'close' }), fade + 60)
      setTimeout(() => this.remove(), fade + patience)
    })
  }

  /** The start has failed: only the message in the hint stays */
  fail() {
    this.attempt(() => {
      if (!this.root) return
      window.clearInterval(this.counting)
      this.send({ kind: 'close' })
      const hint = document.querySelector('#hint')
      if (hint?.querySelector('.wheel')) hint.textContent = 'The area could not be loaded. Please load the page again.'
    })
  }

  private openWorker() {
    const [plate, words] = ['.plate', '.words'].map((name) => this.root?.querySelector<HTMLCanvasElement>(name))
    if (!this.root || !plate?.transferControlToOffscreen || !words) return
    this.worker = new Worker(new URL('./loading-worker.ts', import.meta.url), { type: 'module' })
    this.worker.addEventListener('message', ({ data }: MessageEvent<FromWorker>) => this.hear(data))
    this.worker.addEventListener('error', () => this.dropWorker())
    // a phone that closed the page last time, probably for want of memory, gets the words alone; see notice-killed-page.ts
    const isShort = localItems.getItem('inUse') !== null
    const [canvas, paper] = [isShort ? undefined : plate.transferControlToOffscreen(), words.transferControlToOffscreen()]
    this.send({
      kind: 'open', plate: canvas, words: paper, size: this.measure(this.root), seconds: this.seconds, at: performance.timeOrigin,
      isSmall: Math.min(innerWidth, innerHeight) < 600, isStill: matchMedia('(prefers-reduced-motion: reduce)').matches,
    }, canvas ? [canvas, paper] : [paper])
    this.resizing = new ResizeObserver(() => { if (this.root) this.send({ kind: 'size', size: this.measure(this.root) }) })
    this.resizing.observe(this.root)
    this.followFinger(this.root)
    void this.sendData()
  }

  private async sendData() {
    try {
      const [town, ground, white] = await Promise.all(['town.json', 'ground.webp', 'white.webp'].map(loadPart))
      this.send({ kind: 'data', town, ground, white })
    } catch {
      // the words go on without the plate
    }
  }

  private hear(message: FromWorker) {
    if (message.kind === 'painted') this.root?.classList.add('painted')
    // for scripts that look at the start: how many pictures it had and the longest wait for one in milliseconds
    else performance.mark('loading screen closed', { detail: message })
  }

  private measure(root: HTMLElement): ScreenSize {
    const facts = root.querySelector('.facts')
    if (!facts) throw new Error('The loading screen has no place for its facts')
    return {
      width: root.clientWidth, height: root.clientHeight, pixelRatio: Math.min(devicePixelRatio, mostPixels),
      words: { width: facts.clientWidth, height: facts.clientHeight, font: parseFloat(getComputedStyle(facts).fontSize) },
    }
  }

  private followFinger(root: HTMLElement) {
    root.addEventListener('pointerdown', (event) => {
      this.lastX = event.clientX
      root.setPointerCapture(event.pointerId)
    })
    root.addEventListener('pointermove', ({ clientX, timeStamp }) => {
      if (this.lastX === undefined) return
      this.send({ kind: 'drag', share: (clientX - this.lastX) / innerWidth, at: timeStamp })
      this.lastX = clientX
    })
    for (const name of ['pointerup', 'pointercancel'] as const) root.addEventListener(name, ({ timeStamp }) => {
      this.lastX = undefined
      this.send({ kind: 'drop', at: timeStamp })
    })
  }

  private countFiles() {
    const { arrived, asked } = siteFiles
    this.send({ kind: 'files', arrived, asked })
    this.showPlainLine(`${arrived} of ${asked} files`)
  }

  /** Ends the time of the running step; the time line of the developer tools shows it as well */
  private closeStep() {
    const now = performance.now()
    performance.measure(`loading: ${loadingSteps[this.index].name}`, { start: this.begunAt, end: now })
    this.taken[this.index] = (now - this.begunAt) / 1000
    this.begunAt = now
  }

  /** Facts and line of the page itself, seen where no worker paints them */
  private showPlainLine(text: string) {
    if (!this.root || this.root.classList.contains('painted')) return
    const [fact, line] = ['.fact', '.line i'].map((name) => this.root?.querySelector<HTMLElement>(name))
    const whole = this.seconds.reduce((sum, seconds) => sum + seconds, 0)
    const done = this.seconds.slice(0, this.index).reduce((sum, seconds) => sum + seconds, 0)
    if (fact) fact.textContent = text
    if (line) line.style.transform = `scaleX(${done / whole})`
  }

  private send(message: ToWorker, transfer: Transferable[] = []) {
    this.worker?.postMessage(message, transfer)
  }

  private dropWorker() {
    this.worker?.terminate()
    this.worker = undefined
    this.root?.classList.remove('painted')
  }

  private remove() {
    window.clearInterval(this.counting)
    this.resizing?.disconnect()
    this.worker?.terminate()
    this.worker = undefined
    this.root?.remove()
    this.root = null
  }

  private attempt(work: () => void) {
    try {
      work()
    } catch {
      this.dropWorker()
    }
  }
}

export const loadingScreen = new LoadingScreen()

async function loadPart(name: string) {
  const response = await siteFiles.load(`data/plate/${name}`)
  if (!response.ok) throw new Error(`${response.status} for ${name}`)
  return response.blob()
}
