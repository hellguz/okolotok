import { MathUtils } from 'three/webgpu'
import { createRandom } from '../geometry/create-random'
import type { Climate } from './climates/climate'
import { createGroundState } from './create-ground-state'
import { findDepth } from './find-depth'
import { findLooseSoil } from './find-loose-soil'
import { findOpenSky } from './find-open-sky'
import type { GroundState } from './ground-state'
import { hoursOfYear } from './hours-of-year'
import { passSpell } from './pass-spell'
import { planFronts } from './plan-fronts'
import { planTemperatures } from './plan-temperatures'
import type { Spell } from './spell'
import type { YearFront } from './year-front'

const { euclideanModulo, lerp } = MathUtils
/** Day of the year on which the ground starts bare and dry: after a month of summer nothing is left that would show it */
const firstDay = 151
/** Fronts that the list of the weather before goes back */
const listed = 14

/** The same made-up year of a climate for everybody: what the weather is like at each hour, and what all the hours before have left on the ground */
export class WeatherYear {
  private readonly fronts: YearFront[]
  private readonly temperatures: Float32Array
  /** The ground at the beginning of each day, from firstDay on for as long as somebody has asked for it */
  private readonly mornings: GroundState[] = [createGroundState()]

  private listedLast: { now: number; past: Spell[] } | undefined = undefined

  constructor(climate: Climate) {
    const random = createRandom(climate.seed)
    this.fronts = planFronts({ climate, random })
    this.temperatures = planTemperatures({ climate, fronts: this.fronts, random })
  }

  /** Front of an hour of the year, with the hours that it has already lasted */
  findFront(hour: number) {
    const index = this.findIndex(hour)
    return { front: this.fronts[index], lasted: wrap(hour) - this.fronts[index].start }
  }

  /** Degrees Celsius, without steps from hour to hour */
  findTemperature(hour: number) {
    const before = Math.floor(wrap(hour))
    return lerp(this.temperatures[before], this.temperatures[(before + 1) % hoursOfYear], wrap(hour) - before)
  }

  /** Mean temperature of the hours before an hour */
  findMean({ until, hours }: { until: number; hours: number }) {
    const count = Math.max(Math.round(hours), 1)
    let sum = 0
    for (let i = 0; i < count; i++) sum += this.findTemperature(until - ((i + 0.5) * hours) / count)
    return sum / count
  }

  /** What lies and stands on the ground at an hour; the caller may change it */
  findGround(hour: number) {
    const day = Math.floor(wrap(hour) / 24)
    const state = structuredClone(this.findMorning(euclideanModulo(day - firstDay, 365)))
    this.pass({ state, from: day * 24, to: wrap(hour) })
    return state
  }

  /** The fronts before the one of an hour, as a list to show and to go on from by hand; it starts with the snow and water that lay there */
  listPast(hour: number): Spell[] {
    const now = this.findIndex(hour)
    if (this.listedLast?.now !== now) this.listedLast = { now, past: this.findPast(now) }
    return this.listedLast.past
  }

  /** The fronts of the last hours before an hour, cut to these hours; the last one goes on */
  listFronts({ until, hours }: { until: number; hours: number }): Spell[] {
    const spells: Spell[] = []
    let left = hours
    while (left > 0.001) {
      const { front, lasted } = this.findFront(until - hours + left - 0.0005)
      const length = Math.min(lasted + 0.0005, left)
      const { precipitation, wind, windFrom } = front
      spells.unshift({ hours: length, temperature: this.findMean({ until: until - hours + left, hours: length }), precipitation, wind, windFrom, openSky: findOpenSky(front), snow: 0, puddles: 0 })
      left -= length
    }
    return spells
  }

  private findPast(now: number) {
    const past: Spell[] = []
    for (let i = now - listed; i < now; i++) {
      const front = this.fronts[euclideanModulo(i, this.fronts.length)]
      const { start, hours, precipitation, wind, windFrom } = front
      past.push({ hours, temperature: this.findMean({ until: start + hours, hours }), precipitation, wind, windFrom, openSky: findOpenSky(front), snow: 0, puddles: 0 })
    }
    const { packs, ground } = this.findGround(this.fronts[euclideanModulo(now - listed, this.fronts.length)].start)
    const [snow, puddles] = [findDepth(packs.openGround), ground.puddles]
    return snow + puddles > 0.001 ? [{ ...past[0], hours: 0, snow, puddles }, ...past] : past
  }

  private findIndex(hour: number) {
    const at = wrap(hour)
    let [low, high] = [0, this.fronts.length - 1]
    while (low < high) {
      const middle = Math.ceil((low + high) / 2)
      if (this.fronts[middle].start <= at) low = middle
      else high = middle - 1
    }
    return low
  }

  /** Days go on from the last one that is known, so a date costs only what nobody has asked for before; the first month is only there to forget the bare start */
  private findMorning(index: number) {
    const wanted = index < 30 ? index + 365 : index
    while (this.mornings.length <= wanted) {
      const day = firstDay + this.mornings.length - 1
      const state = structuredClone(this.mornings[this.mornings.length - 1])
      this.pass({ state, from: day * 24, to: (day + 1) * 24 })
      this.mornings.push(state)
    }
    return this.mornings[wanted]
  }

  private pass({ state, from, to }: { state: GroundState; from: number; to: number }) {
    const looseSoil = findLooseSoil((Math.floor(from / 24) % 365) + 1)
    for (let hour = from; hour < to; hour++) {
      const { front } = this.findFront(hour)
      const { precipitation, wind, windFrom } = front
      passSpell({ state, spell: { hours: Math.min(to - hour, 1), temperature: this.findTemperature(hour + 0.5), precipitation, wind, windFrom, openSky: findOpenSky(front), snow: 0, puddles: 0 }, looseSoil, hour: Math.min(hour + 1, to) })
    }
  }
}

function wrap(hour: number) {
  return euclideanModulo(hour, hoursOfYear)
}
