import { localItems } from './storage/place-items'

const key = 'late step'
/** Milliseconds between two looks at the frames, without a frame after which the page counts as stuck, and of frames that must follow a step before it counts as done */
const [interval, stuck, healthy] = [1000, 3000, 1500]
/** Times in a row that the page is found stuck before the picture gets coarser */
const mostHits = 2

/** The step before all others; where it froze, all others are held back */
export const firstStep = 'first frames'

/** step is empty after a visit that went well with some steps held back */
interface Mark { build: string; step: string; held: string[]; seconds: number; memory: number }

interface Needs { isOn: boolean; /** Resolves when the graphics chip has done what it was given */ settle: () => Promise<unknown>; /** The chip or the page does not keep up */ onStuck: (step: string) => void }

/** Does the heavy things that come after the first picture one at a time, and writes each down before it begins. A page that freezes or is closed by the device in such a step leaves its name behind, and the next visit holds that step back until somebody asks for it. Call beat() for every drawn frame */
export class LateSteps {
  /** What the last visit left behind: the step in which it froze, or what it had held back */
  readonly frozen: Mark | undefined
  private readonly held: Set<string>
  private readonly needs: Needs
  private readonly build = document.querySelector<HTMLScriptElement>('script[type=module]')?.src ?? ''
  private readonly asked = new Map<string, () => void>()
  private readonly running: string[] = []
  private lastBeat = performance.now()
  private hits = 0

  constructor(needs: Needs) {
    this.needs = needs
    const mark = needs.isOn ? readMark() : undefined
    this.frozen = mark?.build === this.build ? mark : undefined
    this.held = new Set(this.frozen ? [...this.frozen.held, this.frozen.step].filter((step) => step !== '') : [])
    if (!needs.isOn) return
    this.write()
    setInterval(() => this.look(), interval)
    document.addEventListener('visibilitychange', () => this.followPage())
    window.addEventListener('pagehide', () => this.leave())
  }

  holds(step: string) {
    return this.held.has(step) || this.held.has(firstStep)
  }

  /** Lets everything go on that is held back */
  release() {
    this.held.clear()
    for (const go of this.asked.values()) go()
    this.asked.clear()
    this.write()
  }

  /** Does the work after another step and once it is not held back; resolves when frames have followed it */
  async run({ step, work, after }: { step: string; work: () => Promise<unknown>; after?: Promise<unknown> }) {
    if (!this.needs.isOn) return void (await work())
    await Promise.allSettled([after])
    if (step !== firstStep && this.holds(step)) await new Promise<void>((resolve) => { this.asked.set(step, resolve) })
    this.running.push(step)
    this.write()
    try {
      await work()
      await this.needs.settle()
      await this.seeFrames()
    } finally {
      this.running.splice(this.running.indexOf(step), 1)
      this.write()
    }
  }

  beat() {
    this.lastBeat = performance.now()
  }

  /** Frames that come without a long wait */
  private async seeFrames() {
    const until = performance.now() + healthy
    while (this.lastBeat < until) await new Promise((resolve) => setTimeout(resolve, 200))
  }

  private look() {
    if (document.hidden || performance.now() - this.lastBeat < stuck) {
      this.hits = 0
      return
    }
    if (++this.hits !== mostHits) return
    this.needs.onStuck(this.running.at(-1) ?? 'walking')
  }

  /** A page out of sight draws nothing and is often closed for good */
  private followPage() {
    if (document.hidden) return this.leave()
    this.beat()
    this.write()
  }

  /** Whoever leaves a page that does not answer any more has met a freeze, so its mark stays */
  private leave() {
    if (performance.now() - this.lastBeat < stuck) this.keep('')
  }

  private write() {
    this.keep(this.running.at(-1) ?? '')
  }

  private keep(step: string) {
    if (step === '' && this.held.size === 0) return localItems.removeItem(key)
    const mark: Mark = { build: this.build, step, held: [...this.held], seconds: Math.round(performance.now() / 1000), memory: measureMemory() }
    localItems.setItem(key, JSON.stringify(mark))
  }
}

function readMark(): Mark | undefined {
  const kept = localItems.getItem(key)
  return kept === null ? undefined : JSON.parse(kept)
}

/** Megabytes of the script, which only some browsers tell */
function measureMemory() {
  const memory: unknown = Reflect.get(performance, 'memory')
  return typeof memory === 'object' && memory !== null ? Math.round(Number(Reflect.get(memory, 'usedJSHeapSize')) / 1e6) : 0
}
