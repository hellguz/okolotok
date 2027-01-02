import { loadingScreen } from './loading/loading-screen'
import type { StartReport } from './start-report'
import { siteFiles } from './storage/site-files'

const steps = ['files', 'houses', 'ground and streets', 'sky and light', 'cars', 'trees', 'lawn', 'materials', 'first picture'] as const

/** Milliseconds between two looks at how many files have arrived, and the longest wait until a new text is on the screen */
const [lookEvery, longestWait] = [200, 50]
/** Milliseconds between two looks at whether the start still moves, and how many looks without any change mean that it has stopped: more while files come over a slow connection. A computer that sleeps or is busy looks less often */
const [watchEvery, mostQuiet, mostQuietFiles] = [5000, 24, 72]

/** Drives the loading screen, and behind it, for pages without one, shows a turning wheel in the hint and tells which step of the start runs and how many follow; any other text put into the hint takes the wheel away */
export class StartProgress {
  private hint: HTMLElement
  private report: StartReport | undefined
  private counting = 0
  private watching = 0
  /** The text at the last look, and the number of looks since it changed */
  private seen = ''
  private quiet = 0
  private mostQuiet = mostQuietFiles
  private wheel: Element
  private text = document.createTextNode('')

  constructor({ hint, report }: { hint: HTMLElement; report?: StartReport }) {
    this.hint = hint
    this.report = report
    const wheel = hint.querySelector('.wheel')
    if (!wheel) throw new Error('The hint is missing its wheel')
    this.wheel = wheel
    this.write({ step: 'files' })
    this.counting = window.setInterval(() => this.countFiles(), lookEvery)
    this.watching = window.setInterval(() => this.watch(), watchEvery)
  }

  /** A message, such as the one about missing WebGPU, stays */
  private countFiles() {
    if (!this.text.isConnected) return window.clearInterval(this.counting)
    this.write({ step: 'files', detail: `${siteFiles.arrived} of ${siteFiles.asked}` })
  }

  /** Resolves when the text can be seen, because the work after it holds up the page */
  async begin(step: typeof steps[number]) {
    window.clearInterval(this.counting)
    this.mostQuiet = mostQuiet
    this.write({ step })
    loadingScreen.begin(step)
    // hidden pages get no frames
    await new Promise((resolve) => {
      requestAnimationFrame(() => setTimeout(resolve))
      setTimeout(resolve, longestWait)
    })
  }

  /** What the step is busy with */
  write({ step, detail }: { step: typeof steps[number]; detail?: string }) {
    if (detail && step !== 'files') loadingScreen.tell(detail)
    this.report?.write({ step: `step ${steps.indexOf(step) + 1} of ${steps.length}, ${step}`, detail })
    this.text.data = `Loading ${steps.indexOf(step) + 1} of ${steps.length}: ${step}${detail ? `, ${detail}` : ''}…`
    // the wheel starts again from the top whenever it is put in anew
    if (!this.text.isConnected) this.hint.replaceChildren(this.wheel, this.text)
  }

  /** Says so when nothing has changed for a long time, instead of waiting for ever; a start that goes on after all takes the message away */
  private watch() {
    this.quiet = this.text.data === this.seen ? this.quiet + 1 : 0
    this.seen = this.text.data
    if (this.quiet < this.mostQuiet) return
    window.clearInterval(this.watching)
    // any other message explains more
    if (!this.text.isConnected) return
    this.hint.hidden = false
    this.hint.textContent = 'Loading has stopped. Please load the page again.'
    loadingScreen.fail()
    throw new Error(`The start has stood still for ${(watchEvery * this.mostQuiet) / 1000} seconds at: ${this.seen}`)
  }

  /** The area runs */
  finish() {
    window.clearInterval(this.watching)
    this.report?.finish()
    loadingScreen.finish()
  }
}
