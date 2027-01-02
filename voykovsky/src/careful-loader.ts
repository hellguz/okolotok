import { setConsoleFunction, type WebGPURenderer } from 'three/webgpu'
import type { Place } from './player/walker'
import { describeBrowser } from './measure/describe-browser'
import { lowerDetail } from './pick-detail'
import { reportProblem } from './report-problem'
import { localItems, sessionItems } from './storage/place-items'
import { showFreezeNote } from './ui/show-freeze-note'

/** Frames drawn after each step, so that a chip that cannot take it fails here and not later */
const framesPerStep = 3
const key = 'skipped'
/** Milliseconds within which a second loss of the chip means that starting again does not help */
const soon = 180000
const lostKey = 'lost'
const placeKey = 'place'
const stoppedKey = 'chip stopped'
/** There while a start runs and after a loss of the chip, so that a crash of any kind makes the next start a careful one */
const unfinishedKey = 'unfinished start'

/** Watches the start on a phone; after a crash of the graphics chip the page reloads itself and adds the area in steps, then with light detail, and if that does not help either, without the step that crashed. Computers get everything at once and start again where the walker stood */
export class CarefulLoader {
  /** What this phone could not draw with this build */
  readonly skipped: string[]
  private build = document.querySelector<HTMLScriptElement>('script[type=module]')?.src ?? ''
  /** Whether parts are added one by one, which takes much longer; only after a start that did not finish */
  readonly isStepwise: boolean
  private isCareful: boolean
  private hint: HTMLElement
  private tell: (name: string) => void
  private step = 'start'
  private isLost = false
  /** Whether the chip has told that its memory is full */
  private isShort = false
  private messagesLeft = 12
  private findPlace?: () => Place
  /** Read at once, because later a busy browser may hold up the page for it */
  private savedPlace = sessionItems.getItem(placeKey)

  /** tell shows the name of the part that is being added */
  constructor({ isCareful, hint, tell }: { isCareful: boolean; hint: HTMLElement; tell: (name: string) => void }) {
    this.isCareful = isCareful
    this.hint = hint
    this.tell = tell
    const [build, ...skipped] = (localItems.getItem(key) ?? '').split('|')
    this.skipped = isCareful && build === this.build ? skipped : []
    this.isStepwise = isCareful && localItems.getItem(unfinishedKey) !== null
    if (isCareful) this.markUnfinished()
  }

  skips(name: string) {
    return this.skipped.includes(name)
  }

  watch(renderer: WebGPURenderer) {
    const stopDrawing = renderer.onDeviceLost.bind(renderer)
    renderer.onDeviceLost = (info) => {
      stopDrawing(info)
      if (this.isCareful) this.recover(`${info.message} (${info.reason})`)
      else this.restart()
    }
    if (!this.isCareful) return
    const { backend } = renderer
    // a chip without room for one more list or picture tells so and goes on without it
    if ('device' in backend && backend.device instanceof GPUDevice) backend.device.addEventListener('uncapturederror', ({ error }) => error instanceof GPUOutOfMemoryError && this.lackMemory(error.message))
    setConsoleFunction((type: string, message: string, ...rest: unknown[]) => {
      if (type !== 'log' && this.messagesLeft-- > 0) this.report(`${type}: ${message} ${rest.join(' ')}`)
    })
  }

  /** Tells where the walker is, for the time after the chip was lost */
  follow(findPlace: () => Place) {
    this.findPlace = findPlace
  }

  /** Where the walker stood when the chip was lost, once */
  takePlace(): Place | undefined {
    const place = this.readPlace()
    if (place) sessionItems.removeItem(placeKey)
    this.savedPlace = null
    return place
  }

  /** The same without forgetting it, for what is prepared before the start can no longer fail */
  readPlace(): Place | undefined {
    return this.savedPlace ? JSON.parse(this.savedPlace) : undefined
  }

  /** In which step and why the chip stopped before the page loaded itself again, once */
  takeStop() {
    const stop = sessionItems.getItem(stoppedKey) ?? undefined
    sessionItems.removeItem(stoppedKey)
    return stop
  }

  /** Loads the page again and puts the walker back where they stand */
  startAgain() {
    this.keepPlace()
    location.reload()
  }

  /** The next start tries everything that was left out */
  forgetSkipped() {
    localItems.removeItem(key)
    this.markUnfinished()
  }

  /** Does the work and waits until the chip has drawn it; prepare runs before the first drawing */
  async run({ name, renderer, work, prepare, draw }: { name: string; renderer: WebGPURenderer; work: () => unknown; prepare?: () => Promise<void>; draw?: () => void }) {
    if (this.isCareful && this.skips(name)) return
    this.step = name
    if (!this.isStepwise) return void (await work())
    this.tell(name)
    this.report('begins')
    await work()
    await prepare?.()
    for (let frame = 0; frame < framesPerStep; frame++) {
      draw?.()
      await finishDrawing(renderer)
    }
    await hearOfLoss()
    // the page is about to reload
    if (this.isLost) await new Promise(() => undefined)
    this.report('works')
  }

  /** Call once everything has been drawn */
  finish() {
    this.step = 'walking'
    if (this.isCareful && !this.isLost) localItems.removeItem(unfinishedKey)
  }

  /** Waits until the chip has drawn the picture */
  async settle(renderer: WebGPURenderer) {
    await finishDrawing(renderer)
    await hearOfLoss()
    if (this.isLost) await new Promise(() => undefined)
  }

  private markUnfinished() {
    localItems.setItem(unfinishedKey, 'yes')
  }

  private keepPlace() {
    const place = this.findPlace?.()
    if (place) sessionItems.setItem(placeKey, JSON.stringify(place))
  }

  private restart() {
    if (this.isLost) return
    this.isLost = true
    this.hint.hidden = false
    this.keepPlace()
    const isAgain = Date.now() - Number(sessionItems.getItem(lostKey) ?? 0) < soon
    sessionItems.setItem(lostKey, String(Date.now()))
    if (!isAgain) {
      this.hint.textContent = 'The graphics chip stopped. Starting again where you were…'
      setTimeout(() => location.reload(), 1500)
      return
    }
    this.hint.textContent = 'The graphics chip stopped twice in a short time. Please close other programs that use it, then click to start again.'
    window.addEventListener('click', () => location.reload(), { once: true })
  }

  private recover(reason: string) {
    if (this.isLost) return
    this.isLost = true
    this.report(`graphics chip lost: ${reason}`)
    sessionItems.setItem(stoppedKey, `${this.step}, ${reason}`)
    this.markUnfinished()
    if (!this.isStepwise && this.step !== 'walking') {
      this.hint.textContent = 'The graphics chip stopped. Trying again step by step…'
      setTimeout(() => location.reload(), 1500)
      return
    }
    if (lowerDetail()) return this.startLighter()
    // shadows weigh on every part, so they go before the part itself
    const next = ['sky', 'finish'].includes(this.step) || this.skips('shadows') ? this.step : 'shadows'
    if (this.step === 'walking' || this.step === 'start' || this.skips(next)) {
      this.hint.hidden = true
      return this.explain({ text: 'The graphics chip stopped. Please close the browser completely and open this page again.', reason })
    }
    localItems.setItem(key, [this.build, ...this.skipped, next].join('|'))
    this.hint.textContent = `Too heavy for this phone: ${next}. Trying without it…`
    setTimeout(() => location.reload(), 1500)
  }

  /** The picture goes on, but something is missing in it */
  private lackMemory(reason: string) {
    if (this.isLost || this.isShort) return
    this.isShort = true
    this.report(`no memory: ${reason}`)
    if (!lowerDetail()) return this.explain({ text: 'The graphics chip has run out of memory, so parts of the picture may be missing.', reason })
    this.isLost = true
    sessionItems.setItem(stoppedKey, `${this.step}, ${reason}`)
    this.startLighter()
  }

  private startLighter() {
    this.hint.hidden = false
    this.hint.textContent = 'Full detail was too heavy for this phone. Starting again with light detail…'
    this.keepPlace()
    setTimeout(() => location.reload(), 1500)
  }

  private explain({ text, reason }: { text: string; reason: string }) {
    const lines = () => [`stopped at: ${this.step}, ${reason}`, `without: ${this.skipped.join(', ') || 'nothing'}`, ...describeBrowser()]
    showFreezeNote({ text, lines, action: { label: 'Start again', run: () => this.startAgain() } })
  }

  private report(message: string) {
    reportProblem(`${this.step}: ${message}`)
  }
}

async function finishDrawing({ backend }: WebGPURenderer) {
  if ('device' in backend && backend.device instanceof GPUDevice) await backend.device.queue.onSubmittedWorkDone()
}

/** News of a crash arrives a moment later */
async function hearOfLoss() {
  await new Promise((resolve) => setTimeout(resolve, 120))
}
