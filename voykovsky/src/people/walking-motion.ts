import { type Doorways, modes } from './doorways'
import type { Parties } from './parties'
import type { PeopleGrid } from './people-grid'
import { peopleSettings } from './people-settings'
import { covers, loads, type PeopleState } from './people-state'
import type { Viewer } from './sight'
import type { Steering } from './steering'
import type { WalkFloor } from './walk-floor'
import type { WalkSpace } from './walk-space'
import type { WalkingGround } from './walking-ground'

/** How fast the speed follows the wish, per second, and radians per second that a body turns at most */
const quickness = 4.5
const turning = 4.5
/** Seconds that a slip and its catching step last */
const slipTime = 1.1
/** How fast the length of steps follows the speed, per second, and its smallest and largest share of the usual one */
const adapting = 5
const reaches = { least: 0.4, most: 1.35 }
/** Share of the round in which one foot is about to leave: where those who stand wait */
const ready = 0.09
/** Metres per second at which somebody gets out of a corner */
const easeOut = 0.3
/** Seconds to open or close an umbrella */
const coverTime = 1.2

/** Moves everyone in every picture: smooth speed, no step into walls or into each other, height, and all that the legs need */
export class WalkingMotion {
  private state: PeopleState
  private parties: Parties
  private steering: Steering
  private doorways: Doorways
  private space: WalkSpace
  private floor: WalkFloor
  private ground: WalkingGround
  private grid: PeopleGrid
  private viewer: Viewer
  /** Speeds that a step has been cut to by walls */
  private stepX = 0
  private stepZ = 0
  /** Metres that the person went in this picture */
  private way = 0

  constructor(parts: { state: PeopleState; parties: Parties; steering: Steering; doorways: Doorways; space: WalkSpace; floor: WalkFloor; ground: WalkingGround; grid: PeopleGrid; viewer: Viewer }) {
    this.state = parts.state
    this.parties = parts.parties
    this.steering = parts.steering
    this.doorways = parts.doorways
    this.space = parts.space
    this.floor = parts.floor
    this.ground = parts.ground
    this.grid = parts.grid
    this.viewer = parts.viewer
  }

  /** kind is the kind of way under the feet; chance is from 0 to 1 and decides about slips */
  move(person: number, kind: number, seconds: number, chance: number) {
    const { x, y, z, level } = this.state
    if (this.doorways.mode[person] === modes.free) this.walk(person, seconds)
    else this.goThrough(person, seconds)
    y[person] = this.floor.height(level[person], x[person], z[person])
    this.grid.put(person, x[person], z[person])
    this.moveLegs(person, kind, seconds, chance)
    this.moveCover(person, seconds / coverTime)
  }

  private goThrough(person: number, seconds: number) {
    this.doorways.update(person, seconds)
    this.way = Math.hypot(this.state.vx[person], this.state.vz[person]) * seconds
  }

  private walk(person: number, seconds: number) {
    const { x, z, vx, vz, heading, load, facing } = this.state
    const { wishX, wishZ } = this.steering
    const follow = Math.min(quickness * seconds, 1)
    vx[person] += (wishX[person] - vx[person]) * follow
    vz[person] += (wishZ[person] - vz[person]) * follow
    this.stepX = vx[person] * seconds
    this.stepZ = vz[person] * seconds
    this.keepApart(person, seconds)
    this.cutStep(person, seconds)
    x[person] += this.stepX
    z[person] += this.stepZ
    this.way = Math.hypot(this.stepX, this.stepZ)
    const speed = Math.hypot(vx[person], vz[person])
    if (speed < 0.12 && Number.isNaN(facing[person])) return
    const way = speed < 0.12 ? facing[person] : Math.atan2(vx[person], -vz[person])
    if (speed >= 0.12) facing[person] = NaN
    const turn = Math.atan2(Math.sin(way - heading[person]), Math.cos(way - heading[person]))
    const most = seconds * (load[person] === loads.pram ? turning * 0.5 : turning) * Math.min(speed + 0.3, 1)
    heading[person] += Math.min(Math.max(turn, -most), most)
  }

  /** Bodies that touch are eased apart, and the visitor is let past */
  private keepApart(person: number, seconds: number) {
    const { x, y, z } = this.state
    const { visitor } = peopleSettings.body
    const other = this.steering.near[person]
    if (other >= 0 && this.state.active[other] === 1) this.ease(x[person] - x[other], z[person] - z[other], this.findApart(person, other), 0.6 * seconds)
    if (this.viewer.isWalking && Math.abs(this.viewer.y - y[person]) < 1.5) this.ease(x[person] - this.viewer.x, z[person] - this.viewer.z, visitor, 1.4 * seconds)
  }

  private findApart(person: number, other: number) {
    const { age, party } = this.state
    const isSmall = age[person] === 1 || age[other] === 1 || age[person] === 4 || age[other] === 4
    if (isSmall) return 0.38
    return party[person] === party[other] ? 0.46 : peopleSettings.body.apart
  }

  private ease(dx: number, dz: number, apart: number, most: number) {
    const distance = Math.hypot(dx, dz)
    if (distance >= apart) return
    const push = Math.min(apart - distance, most)
    this.stepX += distance > 0.01 ? (dx / distance) * push : push
    this.stepZ += distance > 0.01 ? (dz / distance) * push : 0
  }

  /** Lets a step slide along walls, and forbids it where that does not help */
  private cutStep(person: number, seconds: number) {
    if (this.stepX === 0 && this.stepZ === 0) return
    if (this.isFree(person, this.stepX, this.stepZ)) return
    const { x, z, vx, vz, level } = this.state
    const px = x[person]
    const pz = z[person]
    const outX = this.space.room(level[person], px + 0.2, pz) - this.space.room(level[person], px - 0.2, pz)
    const outZ = this.space.room(level[person], px, pz + 0.2) - this.space.room(level[person], px, pz - 0.2)
    const size = Math.hypot(outX, outZ)
    if (size > 0.01) {
      const into = (this.stepX * outX + this.stepZ * outZ) / size
      this.stepX -= (Math.min(into, 0) * outX) / size
      this.stepZ -= (Math.min(into, 0) * outZ) / size
      if (this.isFree(person, this.stepX, this.stepZ)) return
      // wedged into a corner: slowly off the wall
      this.stepX = (outX / size) * easeOut * seconds
      this.stepZ = (outZ / size) * easeOut * seconds
      if (this.space.room(level[person], px, pz) < peopleSettings.body.radius + 0.1 && this.isFree(person, this.stepX, this.stepZ)) return
    }
    this.stepX = 0
    this.stepZ = 0
    vx[person] *= 0.5
    vz[person] *= 0.5
  }

  private isFree(person: number, stepX: number, stepZ: number) {
    const { x, z, level, party } = this.state
    const px = x[person]
    const pz = z[person]
    const at = level[person]
    const may = this.parties.mayCross[party[person]]
    const had = this.parties.hadCross[party[person]]
    const room = this.space.room(at, px + stepX, pz + stepZ)
    if (room < peopleSettings.body.radius && room <= this.space.room(at, px, pz)) return false
    // whoever is on a crossing already gets off it on any side
    return this.space.isAllowed(at, px + stepX, pz + stepZ, may, had) || this.space.crossingAt(px, pz) >= 0
  }

  private moveLegs(person: number, kind: number, seconds: number, chance: number) {
    const { speed, phase, stride, wade, care, slip, height, age } = this.state
    const real = this.way / Math.max(seconds, 1e-4)
    const reach = Math.min(Math.max(Math.sqrt(real / peopleSettings.pace[age[person]]), reaches.least), reaches.most)
    const wanted = height[person] * peopleSettings.steps[age[person]] * 2 * reach * this.ground.step[kind]
    speed[person] = real < 0.03 ? 0 : real
    stride[person] += (wanted - stride[person]) * Math.min(seconds * adapting, 1)
    // whoever stands sets out with a step at once
    phase[person] = speed[person] === 0 ? ready + (phase[person] < 0.5 ? 0 : 0.5) : (phase[person] + this.way / stride[person]) % 1
    wade[person] += (this.ground.depth[kind] - wade[person]) * Math.min(seconds * 1.5, 1)
    care[person] += (this.ground.ice[kind] - care[person]) * Math.min(seconds * 1.5, 1)
    if (slip[person] > 0) slip[person] = slip[person] + seconds / slipTime >= 1 ? 0 : slip[person] + seconds / slipTime
    else if (real > 0.5 && chance < (peopleSettings.ice.slipsPerHour / 3600) * seconds * care[person]) slip[person] = 0.001
  }

  /** One cover is put away before the next one opens */
  private moveCover(person: number, share: number) {
    const { cover, coverOpen, nextCover } = this.state
    if (cover[person] === nextCover[person]) {
      if (cover[person] !== covers.none) coverOpen[person] = Math.min(coverOpen[person] + share, 1)
      return
    }
    coverOpen[person] = Math.max(coverOpen[person] - share, 0)
    if (coverOpen[person] === 0) cover[person] = nextCover[person]
  }
}
