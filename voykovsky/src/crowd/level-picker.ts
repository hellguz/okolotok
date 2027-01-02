import { config } from '../config'
import type { Sight } from '../culling/sight'
import type { PeopleState } from '../people/people-state'

const levelCount = 4
/** Seconds in which one mesh level gives way to the next, or somebody appears at the edge of what is drawn */
const change = 0.3
/** Share of a distance that somebody must be past a border before the level changes back */
const slack = 0.08
/** Metres in which people cast a shadow that matters */
const castReach = 40
const dog = 4

/** Chooses who is drawn, at which mesh level, and how far one level has given way to the next. All lists have one entry per person */
export class LevelPicker {
  /** Numbers of the people that need a pose in this picture, the nearest first, and how many there are */
  readonly chosen: Int16Array
  count = 0
  readonly distance: Float32Array
  readonly level: Uint8Array
  /** Level that is going, or -1, and share of the new one */
  readonly former: Int8Array
  readonly fade: Float32Array
  /** Share that is there at all: less at the edge of the crowd and in doorways */
  readonly presence: Float32Array
  readonly isFramed: Uint8Array
  readonly casts: Uint8Array
  private state: PeopleState
  private wasShown: Uint8Array
  private full = new Uint8Array(levelCount)
  private box = { west: 0, east: 0, bottom: 0, top: 0, north: 0, south: 0 }
  private cylinder = { x: 0, z: 0, radius: 0.5, top: 0 }

  constructor(state: PeopleState) {
    this.state = state
    this.chosen = new Int16Array(state.capacity)
    this.distance = new Float32Array(state.capacity)
    this.level = new Uint8Array(state.capacity)
    this.former = new Int8Array(state.capacity).fill(-1)
    this.fade = new Float32Array(state.capacity).fill(1)
    this.presence = new Float32Array(state.capacity)
    this.isFramed = new Uint8Array(state.capacity)
    this.casts = new Uint8Array(state.capacity)
    this.wasShown = new Uint8Array(state.capacity)
  }

  /** casters is the number of people that cast a shadow, also from beside the picture */
  update({ seconds, eye, sight, casters }: { seconds: number; eye: { x: number; y: number; z: number }; sight: Sight; casters: number }) {
    this.wasShown.set(this.isFramed)
    this.collect({ eye, sight, hasCasters: casters > 0 })
    this.full.fill(0)
    let [kept, castersLeft] = [0, casters]
    for (let i = 0; i < this.count; i++) {
      const person = this.chosen[i]
      const isCaster = castersLeft > 0 && this.distance[person] < castReach
      if (isCaster) castersLeft--
      this.casts[person] = isCaster ? 1 : 0
      if (this.isFramed[person] === 1 && !this.assign(person, seconds)) this.isFramed[person] = 0
      if (this.isFramed[person] === 0 && !isCaster) continue
      this.chosen[kept++] = person
    }
    this.count = kept
  }

  /** Lists everybody who may be seen, sorted by distance */
  private collect({ eye, sight, hasCasters }: { eye: { x: number; y: number; z: number }; sight: Sight; hasCasters: boolean }) {
    const { state, distance, chosen, isFramed } = this
    const farthest = config.people.reach[levelCount - 1]
    this.count = 0
    for (let person = 0; person < state.capacity; person++) {
      isFramed[person] = 0
      if (state.active[person] === 0 || state.age[person] === dog || state.doorway[person] > 0.98) continue
      const away = Math.hypot(state.x[person] - eye.x, state.y[person] + 0.9 - eye.y, state.z[person] - eye.z)
      if (away > farthest) continue
      const isSeen = this.isInSight(person, sight)
      if (!isSeen && !(hasCasters && away < castReach)) continue
      isFramed[person] = isSeen ? 1 : 0
      distance[person] = away
      let place = this.count++
      while (place > 0 && distance[chosen[place - 1]] > away) {
        chosen[place] = chosen[place - 1]
        place--
      }
      chosen[place] = person
    }
  }

  private isInSight(person: number, sight: Sight) {
    const { box, cylinder, state } = this
    const [x, y, z] = [state.x[person], state.y[person], state.z[person]]
    box.west = x - 0.7
    box.east = x + 0.7
    box.bottom = y - 0.1
    box.top = y + 2.1
    box.north = z - 0.7
    box.south = z + 0.7
    if (!sight.framesCell(box)) return false
    cylinder.x = x
    cylinder.z = z
    cylinder.top = y + 2
    return !sight.hidesCylinder(cylinder)
  }

  /** False if all levels are full */
  private assign(person: number, seconds: number) {
    const { distance, level, former, fade, presence, full, wasShown } = this
    const { reach, most } = config.people
    const away = distance[person]
    const isNew = wasShown[person] === 0
    let wanted = 0
    while (wanted < levelCount - 1 && away > reach[wanted] * this.findSlack(person, wanted, isNew)) wanted++
    while (wanted < levelCount && full[wanted] >= most[wanted]) wanted++
    if (wanted === levelCount) return false
    full[wanted]++
    if (isNew) {
      former[person] = -1
      fade[person] = 1
    } else if (wanted !== level[person]) {
      former[person] = level[person]
      fade[person] = 0
    }
    level[person] = wanted
    fade[person] = Math.min(fade[person] + seconds / change, 1)
    if (fade[person] >= 1) former[person] = -1
    const edge = Math.min((reach[levelCount - 1] - away) / (reach[levelCount - 1] * 0.08), 1)
    const there = Math.min(edge, (1 - this.state.doorway[person]) * 4, 1)
    presence[person] = isNew ? there : Math.min(there, presence[person] + seconds / change)
    return true
  }

  private findSlack(person: number, border: number, isNew: boolean) {
    if (isNew) return 1
    return this.level[person] <= border ? 1 + slack : 1 - slack
  }
}
