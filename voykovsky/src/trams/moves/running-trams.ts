import { findTramMoment, type TramMoment } from './find-tram-moment'
import { LaneWatch } from './lane-watch'
import { nameTimes } from './name-times'
import type { TramKindName, TramRun } from './plan-day'
import type { TramDay } from './plan-trams'
import { routePaths } from './route-list'
import { RunTimes } from './run-times'
import { TrackPath } from './track-path'
import { TrackQueue } from './track-queue'
import type { TramType } from './tram-type'

/** A tram under way. own is its second of the day in the plan; it falls behind the clock while the tram gives way to somebody. rate is how fast it runs against the clock */
export interface RunningTram {
  run: TramRun
  times: RunTimes
  path: TrackPath
  type: TramType
  own: number
  rate: number
  /** Metres per second as it really moves */
  speed: number
  /** Free metres ahead when somebody last looked, less what was driven since, and the second of the next look */
  room: number
  lookAt: number
  /** Whether it stands or slows down for people, and whether it stands until there is room again */
  isYielding: boolean
  isHeld: boolean
  /** Seconds that it has stood for people; after some it creeps past those beside the rails */
  patience: number
  /** Seconds of standing for the same people; after many only somebody between the rails keeps it back */
  waited: number
  /** Parties of people that got off at this stop */
  letOff: number
  moment: TramMoment
}

/** Longest step in seconds that is still a ride and no jump of the time */
const longestStep = 2
/** Metres per second squared */
const pull = 0.8
const brakes = { usual: { dry: 1.2, slippery: 0.7 }, hardest: { dry: 2.6, slippery: 1.4 } }
/** Metres left free before people, and before the piece of track of another tram */
const gaps = { people: 2.5, tram: 1.5 }
/** A tram that stands goes on when it has this many metres */
const enough = 7
/** Seconds of standing for people after which a tram goes on at this speed, past people close beside it and up to this many metres before one on the rails, and for how many seconds */
const creep = { after: 6, speed: 1.2, gap: 1.2, enough: 1, lasts: 12 }
/** Seconds after which people beside the rails who wait for the tram, while it waits for them, are passed anyway, and for how many seconds */
const insist = { after: 40, lasts: 9 }
/** A late tram shortens its stops down to these seconds before leaving; its doors are open then */
const hurry = { rate: 2, since: 4, until: 12 }
/** Seconds before leaving in which a tram without room keeps its doors open */
const doorsClose = 4.2
const between = 0.25

/** All trams that are in the area at the moment, each with its own delay */
export class RunningTrams {
  readonly list: RunningTram[] = []
  /** Who trams brake for; without it they keep to the plan */
  readonly lanes = new LaneWatch()
  private readonly paths = new Map<string, TrackPath>()
  private readonly spare: RunningTram[] = []
  /** Trams that wait out of sight behind late ones, in the order of the plan */
  private readonly outside: RunningTram[] = []
  private times = new Map<string, RunTimes>()
  private queue: TrackQueue
  private day: TramDay
  private seconds = -Infinity
  private coming = 0

  constructor(private readonly types: Record<TramKindName, TramType>, day: TramDay) {
    for (const [name, way] of day.ways) this.paths.set(name, new TrackPath(way))
    this.day = day
    this.queue = this.follow(day)
  }

  /** Takes over a day; all trams change their places */
  follow(day: TramDay) {
    this.day = day
    this.times = new Map([...day.legs].map(([name, legs]) => [name, new RunTimes(legs)]))
    this.queue = new TrackQueue({ cells: day.cells, times: this.times })
    this.seconds = -Infinity
    this.clear()
    return this.queue
  }

  /** Brings all trams to a second of the day. After a jump they are where the plan has them */
  advance(seconds: number) {
    const elapsed = seconds - this.seconds
    if (elapsed === 0) return
    this.seconds = seconds
    if (elapsed < 0 || elapsed > longestStep) {
      this.clear()
      this.enter({ until: seconds, isJump: true })
      return
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const tram = this.list[i]
      this.drive({ tram, elapsed })
      if (!this.lookUp(tram)) this.leave(i)
    }
    this.enter({ until: seconds, isJump: false })
  }

  pathOf(name: string) {
    const path = this.paths.get(name)
    if (!path) throw new Error(`There is no way ${name}`)
    return path
  }

  /** Runs that enter within some seconds, called one by one */
  forEachComing({ ahead, visit }: { ahead: number; visit: (run: TramRun, times: RunTimes) => void }) {
    const { runs } = this.day
    for (let i = this.coming; i < runs.length && runs[i].leaves[0] <= this.seconds + ahead; i++) visit(runs[i], this.timesOf(runs[i]))
  }

  private drive({ tram, elapsed }: { tram: RunningTram; elapsed: number }) {
    const { moment } = tram
    const late = this.seconds - elapsed - tram.own
    tram.room -= tram.speed * elapsed
    if (this.seconds >= tram.lookAt) {
      tram.lookAt = this.seconds + between
      const isLeaving = moment.stop >= 0 && moment.until > 6
      tram.room = isLeaving ? Infinity : this.lanes.findRoom({ tram, brake: this.pick(brakes.usual), care: this.careOf(tram) }) - (tram.patience > creep.after ? creep.gap : gaps.people)
    }
    const queue = late < 0.01 && !this.queue.isAnyLate ? Infinity : this.queue.findRoom({ tram, list: this.list, seconds: this.seconds - elapsed }) - gaps.tram
    const room = Math.min(tram.room, queue)
    const wanted = tram.patience > creep.after ? creep.enough : enough
    tram.isHeld = room < (tram.isHeld ? wanted : 0.4) || (moment.speed < 0.6 && room < wanted && moment.stop < 0)
    this.lose({ tram, elapsed })
    if (moment.stop >= 0) this.wait({ tram, elapsed, late, isBlocked: room < wanted })
    else this.roll({ tram, elapsed, room })
    tram.isYielding = tram.room < Infinity && tram.room <= queue && (tram.rate < 0.98 || tram.isHeld)
    tram.own = Math.min(tram.own + elapsed * tram.rate, this.seconds)
  }

  /** Patience ends slowly and is back a while after the last person */
  private lose({ tram, elapsed }: { tram: RunningTram; elapsed: number }) {
    if (tram.isYielding && (tram.isHeld || tram.rate === 0)) {
      tram.patience = Math.min(tram.patience + elapsed, creep.after + creep.lasts)
      tram.waited = Math.min(tram.waited + elapsed, insist.after + insist.lasts)
      return
    }
    tram.patience = Math.max(tram.patience - elapsed, 0)
    tram.waited = Math.max(tram.waited - elapsed, 0)
  }

  private careOf({ patience, waited }: RunningTram) {
    if (waited > insist.after) return 'least'
    return patience > creep.after ? 'less' : 'usual'
  }

  private wait({ tram, elapsed, late, isBlocked }: { tram: RunningTram; elapsed: number; late: number; isBlocked: boolean }) {
    const { since, until } = tram.moment
    if (isBlocked && until <= doorsClose + elapsed && until > doorsClose - 1) tram.rate = 0
    else tram.rate = late > 0 && since > hurry.since && until > hurry.until ? hurry.rate : 1
  }

  private roll({ tram, elapsed, room }: { tram: RunningTram; elapsed: number; room: number }) {
    const planned = Math.max(tram.moment.speed, 0.3)
    const allowed = tram.isHeld ? 0 : Math.sqrt(2 * this.pick(brakes.usual) * Math.max(room, 0))
    const target = Math.min(allowed / planned, tram.patience > creep.after ? creep.speed / planned : 1, 1)
    const rate = Math.min(tram.rate, 1)
    tram.rate = target < rate ? Math.max(target, rate - (this.pick(brakes.hardest) * elapsed) / planned) : Math.min(target, rate + (pull * elapsed) / planned)
  }

  private pick({ dry, slippery }: { dry: number; slippery: number }) {
    return this.day.isSlippery ? slippery : dry
  }

  private enter({ until, isJump }: { until: number; isJump: boolean }) {
    const { runs } = this.day
    if (isJump) this.coming = 0
    for (; this.coming < runs.length && runs[this.coming].leaves[0] <= until; this.coming++) {
      const run = runs[this.coming]
      if (run.arrives[run.arrives.length - 1] <= until) continue
      const tram = this.spare.pop() ?? this.create(run)
      tram.run = run
      tram.times = this.timesOf(run)
      tram.path = this.pathOf(run.path)
      tram.type = this.types[run.kind]
      tram.own = isJump ? until : run.leaves[0]
      tram.rate = 1
      tram.room = Infinity
      tram.lookAt = until
      tram.isYielding = false
      tram.isHeld = false
      tram.letOff = 0
      tram.patience = 0
      tram.waited = 0
      if (!isJump) {
        this.outside.push(tram)
        continue
      }
      this.lookUp(tram)
      this.list.push(tram)
    }
    this.letIn(until)
  }

  /** Lets trams in from outside where nobody that was to go before them is in the way */
  private letIn(seconds: number) {
    const { outside, queue, list } = this
    for (let i = 0; i < outside.length; i++) {
      const tram = outside[i]
      let isFree = true
      for (let j = 0; j < i; j++) isFree &&= routePaths[outside[j].run.path].from !== routePaths[tram.run.path].from
      if (!isFree) continue
      findTramMoment({ run: tram.run, times: tram.times, seconds: tram.own, out: tram.moment })
      if (queue.isAnyLate && queue.findRoom({ tram, list, seconds }) < enough) continue
      this.lookUp(tram)
      list.push(tram)
      outside.splice(i--, 1)
    }
  }

  private leave(index: number) {
    this.spare.push(this.list[index])
    this.list.splice(index, 1)
  }

  private clear() {
    while (this.list.length > 0) this.leave(this.list.length - 1)
    this.spare.push(...this.outside)
    this.outside.length = 0
  }

  private lookUp(tram: RunningTram) {
    const { run, times, own, moment } = tram
    const isThere = findTramMoment({ run, times, seconds: own, out: moment })
    tram.speed = moment.speed * tram.rate
    if (moment.stop < 0) tram.letOff = 0
    this.queue.note(this.seconds - own)
    return isThere
  }

  private timesOf(run: TramRun) {
    const times = this.times.get(nameTimes(run))
    if (!times) throw new Error(`There are no times for ${nameTimes(run)}`)
    return times
  }

  private create(run: TramRun): RunningTram {
    return {
      run, times: this.timesOf(run), path: this.pathOf(run.path), type: this.types[run.kind], own: 0, rate: 1, speed: 0, room: Infinity, lookAt: 0, isYielding: false, isHeld: false, letOff: 0, patience: 0, waited: 0,
      moment: { metres: 0, speed: 0, stop: -1, since: 0, until: 0, next: -1, arrivesIn: 0 },
    }
  }
}
