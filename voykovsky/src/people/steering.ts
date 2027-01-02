import type { Parties } from './parties'
import type { PeopleGrid } from './people-grid'
import { peopleSettings } from './people-settings'
import type { PeopleState } from './people-state'
import type { Viewer } from './sight'
import type { VehicleList } from './street-traffic'
import type { TramBridges } from './tram-bridges'
import type { WalkSpace } from './walk-space'

/** Turns that are weighed against each other, radians from the way to the aim, and the shares of the speed for each */
const turns = Float32Array.from([0, 0.22, -0.22, 0.5, -0.5, 0.95, -0.95, 1.5, -1.5, 2.6, -2.6])
/** The last ones lead back and are only looked at beside a vehicle */
const turnsAhead = 9
const sines = turns.map(Math.sin)
const cosines = turns.map(Math.cos)
const paces = Float32Array.from([1, 0.5])
/** Metres ahead at which walls, posts and water are looked for */
const looks = Float32Array.from([0.4, 0.85, 1.5])
/** Seconds that people look ahead, and how many others they mind */
const horizon = 3
const mostOthers = 10
/** Metres to a vehicle from which people keep out of its way, and seconds ahead at which they imagine it; close together at first, or they walk into the end of a tram that is leaving */
const vehicleReach = 16
/** Bodies of two long trams that meet, and one more */
const mostBodies = 7
const vehicleTimes = Float32Array.from([0, 0.4, 0.8, 1.7, 2.8])

/** Chooses which way and how fast a person walks for the next fifth of a second */
export class Steering {
  /** Metres per second that each person is heading for */
  readonly wishX: Float32Array
  readonly wishZ: Float32Array
  /** The nearest other person of the last look, or -1 */
  readonly near: Int16Array
  private state: PeopleState
  private parties: Parties
  private space: WalkSpace
  private grid: PeopleGrid
  private viewer: Viewer
  private bridges: TramBridges
  private found = new Int16Array(40)
  /** Place and speed next to the person who chooses, and metres that both keep */
  private otherX = new Float32Array(mostOthers + 1)
  private otherZ = new Float32Array(mostOthers + 1)
  private otherVx = new Float32Array(mostOthers + 1)
  private otherVz = new Float32Array(mostOthers + 1)
  private otherApart = new Float32Array(mostOthers + 1)
  private others = 0
  private vehicles = new Int16Array(mostBodies)
  private vehicleCount = 0
  /** Metres of room that the person who chooses asks for; whoever is in a narrow corner takes what leads out of it */
  private need = peopleSettings.body.room

  constructor({ state, parties, space, grid, viewer, bridges }: { state: PeopleState; parties: Parties; space: WalkSpace; grid: PeopleGrid; viewer: Viewer; bridges: TramBridges }) {
    this.state = state
    this.parties = parties
    this.space = space
    this.grid = grid
    this.viewer = viewer
    this.bridges = bridges
    this.wishX = new Float32Array(state.capacity)
    this.wishZ = new Float32Array(state.capacity)
    this.near = new Int16Array(state.capacity).fill(-1)
  }

  /** Lets a person stand still */
  rest(person: number) {
    this.wishX[person] = 0
    this.wishZ[person] = 0
  }

  /** Writes the best way to a place at up to a speed; plain numbers, because this runs over a thousand times per second */
  choose(person: number, aimX: number, aimZ: number, speed: number, list: VehicleList | undefined) {
    const { x, z } = this.state
    const px = x[person]
    const pz = z[person]
    this.lookAround(person, px, pz)
    this.lookForVehicles(px, pz, list)
    if (this.vehicleCount > 0 && this.state.level[person] === 0 && this.bridges.isBelow(px, pz)) this.vehicleCount = 0
    this.need = Math.min(peopleSettings.body.room, this.space.room(this.state.level[person], px, pz) + 0.03)
    const far = Math.hypot(aimX - px, aimZ - pz)
    if ((far < 0.12 || speed < 0.05) && this.vehicleCount === 0) {
      this.rest(person)
      return
    }
    const dx = far < 0.12 ? 0 : (aimX - px) / far
    const dz = far < 0.12 ? 0 : (aimZ - pz) / far
    const walk = Math.max(speed, this.vehicleCount > 0 ? 0.7 : 0.05)
    let best = this.weighStand(person, px, pz, speed, list)
    let bestX = 0
    let bestZ = 0
    const choices = this.vehicleCount > 0 ? turns.length : turnsAhead
    for (let turn = 0; turn < choices; turn++) {
      const wayX = dx * cosines[turn] - dz * sines[turn]
      const wayZ = dx * sines[turn] + dz * cosines[turn]
      if (wayX === 0 && wayZ === 0) break
      const onGround = this.weighGround(person, px, pz, wayX, wayZ, far)
      if (onGround > 50) continue
      // whoever has to turn aside turns right rather than left
      const turned = Math.abs(turns[turn]) * 0.9 + (turns[turn] < 0 ? 0.12 : 0)
      for (let pace = 0; pace < paces.length; pace++) {
        const vx = wayX * walk * paces[pace]
        const vz = wayZ * walk * paces[pace]
        const steady = Math.hypot(vx - this.wishX[person], vz - this.wishZ[person]) * 0.18
        let cost = onGround + turned + steady + (1 - paces[pace]) * 0.8
        if (cost < best) cost += this.weighOthers(vx, vz)
        if (cost < best) cost += this.weighVehicles(px, pz, vx, vz, list)
        if (cost >= best) continue
        best = cost
        bestX = vx
        bestZ = vz
      }
    }
    this.wishX[person] = bestX
    this.wishZ[person] = bestZ
  }

  private weighStand(person: number, px: number, pz: number, speed: number, list: VehicleList | undefined) {
    const wet = this.state.level[person] === 0 && this.space.isWet(px, pz) ? 0.5 : 0
    return 1.9 + wet + (speed < 0.05 ? -1.9 : 0) + this.weighOthers(0, 0) * 0.5 + this.weighVehicles(px, pz, 0, 0, list)
  }

  /** How bad the ground is along a way: above 50 it is blocked at once */
  private weighGround(person: number, px: number, pz: number, wayX: number, wayZ: number, far: number) {
    const level = this.state.level[person]
    const party = this.state.party[person]
    const may = this.parties.mayCross[party]
    const had = this.parties.hadCross[party]
    const { need } = this
    let cost = 0
    for (let i = 0; i < looks.length; i++) {
      const look = Math.min(looks[i], Math.max(far, 0.4))
      const x = px + wayX * look
      const z = pz + wayZ * look
      const room = this.space.room(level, x, z)
      if (room < need || !this.space.isAllowed(level, x, z, may, had)) return i === 0 ? 100 : cost + 3 / (i + 0.5)
      if (room < need + 0.2) cost += (need + 0.2 - room) * 1.2
      if (level === 0 && this.space.isWet(x, z)) cost += 0.35
      if (look >= far) break
    }
    return cost
  }

  /** How soon and how closely others would be passed */
  private weighOthers(vx: number, vz: number) {
    let cost = 0
    for (let i = 0; i < this.others; i++) {
      const rx = this.otherX[i]
      const rz = this.otherZ[i]
      const ux = vx - this.otherVx[i]
      const uz = vz - this.otherVz[i]
      const apart = this.otherApart[i]
      const quick = ux * ux + uz * uz
      const closing = rx * ux + rz * uz
      const now = Math.hypot(rx, rz)
      // two in one place cannot walk into each other: any way out is good
      if (now < 0.15 && (vx !== 0 || vz !== 0)) continue
      if (closing <= 0 || quick < 1e-4) {
        if (now < apart) cost += (1 - now / apart) * 1.5
        continue
      }
      const time = Math.min(closing / quick, horizon)
      const missX = rx - ux * time
      const missZ = rz - uz * time
      const miss = Math.hypot(missX, missZ)
      if (miss < apart) cost += (1 - miss / apart) * (3.2 - time * 0.85) + 0.25
    }
    return cost
  }

  /** Whether a way ends in front of a car or tram */
  private weighVehicles(px: number, pz: number, vx: number, vz: number, list: VehicleList | undefined) {
    if (!list) return 0
    let cost = 0
    for (let k = 0; k < this.vehicleCount; k++) {
      const v = this.vehicles[k]
      const wayX = Math.sin(list.heading[v])
      const wayZ = -Math.cos(list.heading[v])
      // people pass close in front of a tram that has stopped for them, otherwise both would wait for each other
      const room = list.speed[v] < 1 ? 0.2 : 0.6
      for (let i = 0; i < vehicleTimes.length; i++) {
        const time = vehicleTimes[i]
        const dx = px + vx * time - list.x[v] - wayX * list.speed[v] * time
        const dz = pz + vz * time - list.z[v] - wayZ * list.speed[v] * time
        const along = Math.abs(dx * wayX + dz * wayZ) - list.halfLength[v] - room
        const beside = Math.abs(dx * wayZ - dz * wayX) - list.halfWidth[v] - 0.55
        if (along < 0 && beside < 0) cost += 3 + Math.min(-beside, 1.5) * 2
      }
    }
    return cost
  }

  /** Collects the others near a person and the visitor, as seen from the person */
  private lookAround(person: number, px: number, pz: number) {
    const { x, y, z, vx, vz, party, doorway, age } = this.state
    const { apart, visitor } = peopleSettings.body
    const count = this.grid.collect(px, pz, 2, this.found)
    this.others = 0
    this.near[person] = -1
    let nearest = Infinity
    for (let i = 0; i < count && this.others < mostOthers; i++) {
      const other = this.found[i]
      if (other === person || doorway[other] > 0.5 || Math.abs(y[other] - y[person]) > 1.5) continue
      const dx = x[other] - px
      const dz = z[other] - pz
      const distance = dx * dx + dz * dz
      if (distance < nearest) {
        nearest = distance
        this.near[person] = other
      }
      const isOwn = party[other] === party[person]
      const isSmall = age[other] === 1 || age[other] === 4 || age[person] === 1 || age[person] === 4
      this.add(dx, dz, vx[other], vz[other], isOwn ? (isSmall ? 0.4 : 0.48) : apart + 0.12)
    }
    if (!this.viewer.isWalking || Math.abs(this.viewer.y - y[person]) > 1.5) return
    const dx = this.viewer.x - px
    const dz = this.viewer.z - pz
    if (dx * dx + dz * dz < 25) this.add(dx, dz, 0, 0, visitor + 0.15)
  }

  private add(dx: number, dz: number, vx: number, vz: number, apart: number) {
    const i = this.others++
    this.otherX[i] = dx
    this.otherZ[i] = dz
    this.otherVx[i] = vx
    this.otherVz[i] = vz
    this.otherApart[i] = apart
  }

  private lookForVehicles(px: number, pz: number, list: VehicleList | undefined) {
    this.vehicleCount = 0
    if (!list) return
    for (let v = 0; v < list.count && this.vehicleCount < this.vehicles.length; v++) {
      const dx = px - list.x[v]
      const dz = pz - list.z[v]
      if (Math.abs(dx) > vehicleReach || Math.abs(dz) > vehicleReach) continue
      const along = dx * Math.sin(list.heading[v]) - dz * Math.cos(list.heading[v])
      const beside = Math.abs(dx * Math.cos(list.heading[v]) + dz * Math.sin(list.heading[v]))
      const sweep = list.halfLength[v] + Math.max(list.speed[v], 0) * 3 + 1.5
      if (along > -list.halfLength[v] - 1.5 && along < sweep && beside < list.halfWidth[v] + 2) this.vehicles[this.vehicleCount++] = v
    }
  }
}
