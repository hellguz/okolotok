import { countStanding } from './count-standing'
import { type PartyKind, partyMembers } from './party-kinds'
import type { Parties } from './parties'
import type { PartyKeeper, StandingPlace } from './party-keeper'
import type { StandingSpot } from './standing-spot'
import type { WalkingWeather } from './walking-weather'

/** Seconds that the same people stay at least, and by how much longer some do */
const stay = { least: 150, more: 300 }
/** Metres between two who belong together, and from the middle of a group of 0 to 4 people to each of them */
const beside = 0.64
const radii = [0, 0, 0.48, 0.58, 0.68]
/** Metres between two on a bench */
const seatWidth = 0.62
/** Who stands together, by their number */
const groups: PartyKind[][] = [[], ['adult', 'adult', 'adult', 'elder'], ['pair', 'pair', 'elders', 'parentAndChild'], ['friends', 'friends', 'family']]

/** Fills the spots where people stand, wait or sit, and changes who is there while nobody looks */
export class StandingPeople {
  private spots: StandingSpot[]
  private keeper: PartyKeeper
  private parties: Parties
  private weather: WalkingWeather
  private random: () => number
  /** Seconds until the people of each spot may change */
  private left: Float32Array
  private cursor = 0

  constructor({ spots, keeper, parties, weather, random }: { spots: StandingSpot[]; keeper: PartyKeeper; parties: Parties; weather: WalkingWeather; random: () => number }) {
    this.spots = spots
    this.keeper = keeper
    this.parties = parties
    this.weather = weather
    this.random = random
    this.left = new Float32Array(spots.length)
  }

  /** Also when people are switched on again, so whoever stood there before goes first */
  settle() {
    for (let spot = 0; spot < this.spots.length; spot++) {
      this.clear(spot)
      this.fill(spot)
    }
  }

  /** Looks at one spot per picture */
  update(seconds: number) {
    if (this.spots.length === 0) return
    for (let spot = 0; spot < this.spots.length; spot++) this.left[spot] -= seconds
    this.cursor = (this.cursor + 1) % this.spots.length
    const isOver = this.left[this.cursor] <= 0 || countStanding({ spot: this.spots[this.cursor], weather: this.weather, chance: 1 }) === 0
    if (!isOver || this.isSpotSeen(this.cursor)) return
    this.clear(this.cursor)
    this.fill(this.cursor)
  }

  private isSpotSeen(spot: number) {
    const { parties, keeper } = this
    for (let party = 0; party < parties.capacity; party++) if (parties.spot[party] === spot && keeper.isPartySeen(party)) return true
    return false
  }

  private clear(spot: number) {
    for (let party = 0; party < this.parties.capacity; party++) if (this.parties.spot[party] === spot) this.keeper.release(party)
  }

  private fill(spot: number) {
    this.left[spot] = stay.least + this.random() * stay.more
    const count = countStanding({ spot: this.spots[spot], weather: this.weather, chance: this.random() })
    if (count === 0) return
    const { kind } = this.spots[spot]
    if (kind === 'group') this.fillGroup(spot, count)
    else if (kind === 'waiting') this.fillLine(spot, count)
    else this.fillBench(spot, count)
  }

  /** Around the middle, all looking at it more or less */
  private fillGroup(spot: number, count: number) {
    const { at, level = 0 } = this.spots[spot]
    const first = this.random() * Math.PI * 2
    const radius = radii[Math.min(count, radii.length - 1)]
    const places = Array.from({ length: count }, (_, i): StandingPlace => {
      const angle = first + ((i + (this.random() - 0.5) * 0.3) / count) * Math.PI * 2
      const far = radius * (0.95 + this.random() * 0.25)
      return { x: at[0] + Math.sin(angle) * far, z: at[1] - Math.cos(angle) * far, heading: angle + Math.PI + this.spread(0.5), isSeated: false }
    })
    this.place({ spot, level, places })
  }

  /** One by one or side by side along the line */
  private fillLine(spot: number, count: number) {
    const { at, to, look, level = 0 } = this.spots[spot]
    if (!to || !look) throw new Error('Those who wait need a line and something to look at')
    const length = Math.hypot(to[0] - at[0], to[1] - at[1])
    const [dirX, dirZ] = [(to[0] - at[0]) / length, (to[1] - at[1]) / length]
    // across the line towards what they look at
    const side = (look[0] - at[0]) * -dirZ + (look[1] - at[1]) * dirX > 0 ? 1 : -1
    const heading = Math.atan2(-dirZ * side, -dirX * side)
    const sizes: number[] = []
    for (let left = count; left > 0; left -= sizes[sizes.length - 1]) sizes.push(Math.min(left, this.pickSize()))
    sizes.forEach((size, i) => {
      const along = ((i + 0.5 + this.spread(0.55)) / sizes.length) * length
      const inwards = this.spread(0.7)
      // most look over the track, some along it for the train
      const turn = this.random() < 0.3 ? this.spread(2.4) : this.spread(0.7)
      const places = Array.from({ length: size }, (_, k): StandingPlace => {
        const metres = along + (k - (size - 1) / 2) * beside
        const back = inwards + this.spread(0.2)
        const inner = size > 1 ? ((size - 1) / 2 - k) * 0.7 * side : 0
        return { x: at[0] + dirX * metres - dirZ * back, z: at[1] + dirZ * metres + dirX * back, heading: heading + turn - inner + this.spread(0.3), isSeated: false }
      })
      this.place({ spot, level, places })
    })
  }

  private fillBench(spot: number, count: number) {
    const { at, look, level = 0 } = this.spots[spot]
    if (!look) throw new Error('Those who sit need something to look at')
    const heading = Math.atan2(look[0] - at[0], at[1] - look[1])
    const aside = count === 1 ? this.spread(0.8) : 0
    const places = Array.from({ length: count }, (_, i): StandingPlace => {
      const off = aside + (i - (count - 1) / 2) * seatWidth
      return { x: at[0] + Math.cos(heading) * off, z: at[1] + Math.sin(heading) * off, heading, isSeated: true }
    })
    this.place({ spot, level, places })
  }

  /** Parties have three members at most, so four people are two pairs */
  private place({ spot, level, places }: { spot: number; level: number; places: StandingPlace[] }) {
    const size = places.length > 3 ? 2 : places.length
    if (size === 0) return
    const kinds = groups[size]
    const kind = kinds[Math.floor(this.random() * kinds.length)]
    if (partyMembers[kind].length !== size) throw new Error(`${kind} is not a party of ${size}`)
    this.keeper.stand({ kind, spot, level, places: places.slice(0, size) })
    this.place({ spot, level, places: places.slice(size) })
  }

  private pickSize() {
    const chance = this.random()
    return chance < 0.6 ? 1 : chance < 0.92 ? 2 : 3
  }

  /** Evenly from minus half of the width to plus half of it */
  private spread(width: number) {
    return (this.random() - 0.5) * width
  }
}
