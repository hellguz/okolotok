import type { Color, CubeRenderTarget, RenderTarget } from 'three/webgpu'
import { config } from '../config'
import { findSunPosition } from '../environment/find-sun-position'

/** Everything about the light of one hour that takes long to work out; neighbours can be mixed */
export interface LightKey {
  /** Where the sun stands, as text to compare */
  sun: string
  /** How far the sun gets into the clouds, nothing at night */
  shade: RenderTarget | undefined
  /** Blurred sky above black ground, its colours by SkyProbe, and the brightness of the first of them */
  reflection: CubeRenderTarget
  colours: Color[]
  light: number
  /** Sunny ground, see Surroundings */
  sunny: Float32Array
}

/** Hours between two looks at the sun while the day is planned */
const look = 1 / 30
/** Elevations in degrees between which the colours of the sky change fast */
const [dark, bright] = [-12, 8]
/** Longest gap at night in hours */
const nightGap = 6

/** Light of some hours of one day, close together where it changes fast, so that every hour in between can be shown at once */
export class DayAlbum {
  private hours: number[] = []
  private keys: (LightKey | undefined)[] = []

  /** Picks the hours for a date; their light has to be added */
  plan(date: { month: number; day: number }) {
    this.clear()
    const { turned, risen } = config.change
    let before = findSunPosition({ ...date, hour: 0 })
    let progress = 0
    this.hours.push(0)
    for (let hour = look; hour < 24 - look; hour += look) {
      const sun = findSunPosition({ ...date, hour })
      const isFast = sun.elevation > dark && sun.elevation < bright
      const way = Math.abs(((sun.azimuth - before.azimuth + 540) % 360) - 180) / turned
      progress += sun.elevation < dark ? look / nightGap : Math.max(isFast ? Math.abs(sun.elevation - before.elevation) / risen : 0, way)
      // the sun goes out within a degree of the horizon, a bend that no mix can follow
      const isRiseOrSet = sun.elevation > 0 !== before.elevation > 0
      before = sun
      if (progress < 1 && !isRiseOrSet) continue
      this.hours.push(hour)
      progress = 0
    }
    this.hours.push(24)
    // every other hour is made first, and the last one has to be among them
    if (this.hours.length % 2 === 0) this.hours.splice(-1, 0, (24 + this.hours[this.hours.length - 2]) / 2)
    this.keys = this.hours.map(() => undefined)
  }

  /** The closest light before and after an hour, or undefined while it is not there yet */
  around(hour: number) {
    const next = this.hours.findIndex((other) => other >= hour)
    if (next < 0) return undefined
    const first = Math.max(next - 1, 0)
    for (const [low, high] of [[first, next], [first - (first % 2), next + (next % 2)]]) {
      const [from, to] = [this.keys[low], this.keys[high]]
      const gap = this.hours[high] - this.hours[low]
      if (from && to) return { from, to, share: gap > 0 ? (hour - this.hours[low]) / gap : 0 }
    }
    return undefined
  }

  /** The hour to add next: every other one first, those near the given hour before the rest */
  next(hour: number) {
    const missing = this.hours.map((_, i) => i).filter((i) => !this.keys[i])
    missing.sort((a, b) => (a % 2) - (b % 2) || Math.abs(this.hours[a] - hour) - Math.abs(this.hours[b] - hour))
    return missing.length > 0 ? { hour: this.hours[missing[0]], isSpare: missing[0] % 2 === 1 } : undefined
  }

  add({ hour, key }: { hour: number; key: LightKey }) {
    const i = this.hours.indexOf(hour)
    if (i < 0) throw new Error(`The album has no place for hour ${hour}`)
    this.keys[i] = key
  }

  /** Hours that are there and hours planned */
  get progress() {
    return { done: this.keys.filter((key) => key).length, all: this.keys.length }
  }

  clear() {
    for (const key of this.keys) if (key) disposeKey(key)
    this.hours = []
    this.keys = []
  }
}

export function disposeKey({ shade, reflection }: Pick<LightKey, 'shade' | 'reflection'>) {
  shade?.dispose()
  reflection.dispose()
}
