import { applyDetail } from '../apply-detail'
import { config } from '../config'
import { detailParts, type DetailPart } from '../detail-parts'
import { nextFrame } from '../next-frame'
import { detailNames, findDetailStep, keepDetail, type ChosenDetail, type DetailName, type DetailStep } from '../pick-detail'

/** What a changed part still needs before the picture shows it: the finishing steps put together again, or the programs of the whole scene built again, with work for the turn in which they take over */
export interface Follow { needs: 'steps' | 'programs'; atSwap?: () => void }

/** Brings one part of the picture in line with the config while the page runs. Resolves when the picture shows it, or to what is left to do */
export type PartChange = () => void | Follow | Promise<void | Follow>

interface Input {
  isPhone: boolean
  level: string
  chosen: ChosenDetail
  skipped: readonly string[]
  changes: Record<DetailName, PartChange>
  /** Puts the finishing steps together again, with all programs of the scene if asked; atSwap runs in the turn in which they take over */
  remakePicture: (work: { hasPrograms: boolean; atSwap: () => void }) => Promise<unknown>
  /** What the start does to the config after the detail is in it */
  settle: () => void
  /** Finds the level of this computer after the wanted one has changed, and does what the level alone asks for */
  findLevel: () => Promise<string>
  /** Called when the picture shows everything that was chosen; isChanged says whether anything was made anew for it */
  onShown: (isChanged: boolean) => void
  tryAll: () => void
}

/** Cheap parts first, so that they show at once; what takes long comes last */
const order: DetailName[] = ['points', 'houses', 'views', 'ahead', 'glow', 'sunShadows', 'corners', 'sky', 'skyline', 'litter', 'lawn', 'textures', 'trees']

/** Parts that workers make for most of their time, which go on beside the changes of the others */
const beside: DetailName[] = ['textures']

/** The values of the config that each part can change */
const keys = new Map(detailNames.map((name) => [name, listKeys(detailParts[name])]))

/** The detail of every part of the picture, which the settings panel changes while the page runs: the choice is kept for the next visit, the config follows, and each part that differs is made anew by its own change. One change works at a time and always towards the last choice, so quick taps end in what was tapped last */
export class LiveDetail {
  readonly isPhone: boolean
  /** Steps of the start that crashed this phone and are left out */
  readonly skipped: readonly string[]
  /** Loads the page again with what was left out */
  readonly tryAll: () => void
  private readonly input: Input
  private wanted: ChosenDetail
  private now: string
  /** The values that the picture shows for each part, and the step they belong to */
  private readonly shown = new Map<DetailName, string>()
  private readonly shownSteps = new Map<DetailName, DetailStep>()
  /** Parts that wait for the finishing steps or programs, with the step they were changed to, and what is to happen then */
  private readonly waiting = new Map<DetailName, DetailStep>()
  private follows: Follow[] = []
  /** Changes that run beside the others, until they end */
  private readonly running = new Map<DetailName, Promise<unknown>>()
  private isWorking = false
  private hasChanged = false
  private isFindingLevel = false

  /** Call when the config holds the detail that the start has built */
  constructor(input: Input) {
    this.input = input
    this.isPhone = input.isPhone
    this.skipped = input.skipped
    this.tryAll = input.tryAll
    this.wanted = input.chosen
    this.now = input.level
    for (const name of detailNames) {
      this.shown.set(name, describe(name))
      this.shownSteps.set(name, this.stepOf(name))
    }
  }

  /** phone, laptop or strong */
  get level() {
    return this.now
  }

  /** Parts that somebody chose a step for */
  get chosen() {
    return this.wanted
  }

  /** While the picture does not show everything that was chosen */
  get isBusy() {
    return this.isWorking || this.isFindingLevel
  }

  /** While a part is being made for the step that was chosen, or waits for its turn */
  isMaking(name: DetailName) {
    return this.waiting.has(name) || this.shownSteps.get(name) !== this.stepOf(name)
  }

  /** Keeps the choice and shows it */
  change(chosen: ChosenDetail) {
    keepDetail(chosen)
    this.wanted = chosen
    void this.work()
  }

  /** Call after another level was asked for */
  async changeLevel() {
    this.isFindingLevel = true
    try {
      this.now = await this.input.findLevel()
    } finally {
      this.isFindingLevel = false
    }
    await this.work()
  }

  private stepOf(name: DetailName) {
    return findDetailStep({ name, level: this.now, chosen: this.wanted })
  }

  private async work() {
    if (this.isWorking) return
    this.isWorking = true
    const problems: unknown[] = []
    // the choice may change during every wait, so each round looks at it again; a part that fails does not hold up the others
    for (;;) {
      try {
        if (await this.changeNext()) continue
        // what runs beside may have to run once more for a newer choice
        if (this.running.size > 0) await Promise.race(this.running.values())
        else if (!(await this.finish())) break
      } catch (problem) {
        problems.push(problem)
      }
    }
    this.isWorking = false
    this.input.onShown(this.hasChanged)
    this.hasChanged = false
    if (problems.length > 0) throw problems[0]
  }

  /** Writes the choice into the config and changes the first part that the picture shows differently; false when there is none */
  private async changeNext() {
    applyDetail({ level: this.now, chosen: this.wanted })
    this.input.settle()
    const name = order.find((part) => describe(part) !== this.shown.get(part) && !this.running.has(part))
    for (const part of order) if (describe(part) === this.shown.get(part) && !this.waiting.has(part) && !this.running.has(part)) this.shownSteps.set(part, this.stepOf(part))
    if (!name) return false
    this.hasChanged = true
    const changing = this.changePart(name)
    if (!beside.includes(name)) return changing
    const ending = changing.finally(() => this.running.delete(name))
    // whoever waits for it hears of a failure; until then it is not one that nobody took note of
    ending.catch(() => undefined)
    this.running.set(name, ending)
    return true
  }

  private async changePart(name: DetailName) {
    const [values, step] = [describe(name), this.stepOf(name)]
    try {
      performance.mark(`detail ${name} begins`)
      const follow = await this.input.changes[name]()
      performance.mark(`detail ${name} made`)
      if (follow) this.follows.push(follow)
      if (follow) this.waiting.set(name, step)
      else this.shownSteps.set(name, step)
      // each part has a frame of its own, as some redraw much at once
      await nextFrame()
    } finally {
      // also after a failure, which would repeat itself for ever
      this.shown.set(name, values)
    }
    return true
  }

  /** Does what the changed parts left to do, all of it at once; false when there was nothing */
  private async finish() {
    if (this.follows.length === 0) return false
    const follows = this.follows.splice(0)
    const steps = new Map(this.waiting)
    performance.mark('detail picture begins')
    await this.input.remakePicture({ hasPrograms: follows.some(({ needs }) => needs === 'programs'), atSwap: () => follows.forEach(({ atSwap }) => atSwap?.()) })
    for (const [name, step] of steps) {
      this.shownSteps.set(name, step)
      if (this.waiting.get(name) === step) this.waiting.delete(name)
    }
    return true
  }
}

/** Sections of the config and their entries that any step of a part sets */
function listKeys(part: DetailPart) {
  const entries = [part.finest, part.medium, part.light].flatMap((values) => Object.entries(values ?? {})).flatMap(([section, values]) => Object.keys(values).map((key) => `${section} ${key}`))
  return [...new Set(entries)].map((entry) => entry.split(' '))
}

/** What the config says about a part right now, as text to compare */
function describe(name: DetailName) {
  return JSON.stringify((keys.get(name) ?? []).map(([section, key]) => Reflect.get(Reflect.get(config, section), key)))
}
