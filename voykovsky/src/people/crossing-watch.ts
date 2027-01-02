import type { StreetTraffic } from './street-traffic'
import type { WalkNetwork } from './walk-network'

/** Seconds of the lights while no traffic module gives them: a whole round and the green for people */
const round = 90
const green = 25

/** Whether people may cross now, and who is at each crossing, for cars and trams to brake */
export class CrossingWatch {
  /** People on the way over each crossing, and those who stand at it and want to cross */
  readonly walking: Uint8Array
  readonly waiting: Uint8Array
  readonly length: Float32Array
  /** Set by whoever moves cars and trams; without it lights go round by themselves and streets are empty */
  traffic: StreetTraffic | undefined = undefined
  private network: WalkNetwork
  private clock = 0

  constructor(network: WalkNetwork) {
    this.network = network
    this.walking = new Uint8Array(network.crossings.length)
    this.waiting = new Uint8Array(network.crossings.length)
    this.length = Float32Array.from(network.crossings, ({ a, b }) => Math.hypot(b[0] - a[0], b[1] - a[1]))
  }

  update(seconds: number) {
    this.clock = (this.clock + seconds) % round
    this.walking.fill(0)
    this.waiting.fill(0)
  }

  /** Whether somebody at this speed gets to the other side in time */
  isOpen(crossing: number, speed: number) {
    const needed = this.length[crossing] / speed
    if (this.network.crossings[crossing].hasSignals) return this.greenLeft(crossing) > Math.min(needed, green - 6)
    return this.traffic === undefined || this.traffic.secondsToVehicle(crossing) > needed + 1.5
  }

  /** Seconds of green left for people, 0 while they have red */
  greenLeft(crossing: number) {
    if (this.traffic?.greenLeft) return this.traffic.greenLeft(crossing)
    return Math.max(green - this.clock, 0)
  }
}
