import type { WalkFloor } from '../people/walk-floor'
import type { Area, Point2 } from '../world/area'
import { curbHalf, kerbHeight, verge } from '../world/kerb-height'
import type { TramFloors } from './tram-floors'

/** Metres of a cell in which kerbs are looked up, and height of a step of the stairs, as add-bridges.ts builds them */
const cellSize = 4
const stepRise = 0.15
const cellsAcross = 4096
/** Stairs and kerbs have treads this much below their line */
const treadBelow = 0.02
const numbersPerKerb = 6
const numbersPerFlight = 9

/** The drawn snow above the ground, see SnowCaps.heightAt */
export interface FootSnow { heightAt(place: { x: number; z: number; from: { x: number; z: number } }): number }

/** What a shoe stands on: the floor of the walkers with real kerbs, the slope behind them, the single steps of stairs and the floors of standing trams. Makes no garbage */
export class FootGround {
  private area: Area
  private floor: WalkFloor
  /** x, z, direction and length of every straight piece of kerb, and one spare number */
  private kerbs: Float32Array
  private cells = new Map<number, number[]>()
  /** Middle of the lower edge, direction and length of the way up, half width, lower height, rise and number of steps */
  private flights: Float32Array
  private spot: Point2 = [0, 0]
  private snow: FootSnow
  private trams: Pick<TramFloors, 'heightAt'>
  /** Where to look for snow and where it is seen from; follow() sets the second */
  private place = { x: 0, z: 0, from: { x: 0, z: 0 } }

  constructor({ area, floor, snow, trams }: { area: Area; floor: WalkFloor; snow: FootSnow; trams: Pick<TramFloors, 'heightAt'> }) {
    this.snow = snow
    this.trams = trams
    this.area = area
    this.floor = floor
    this.kerbs = Float32Array.from(area.curbs.flatMap((line) => line.slice(1).flatMap((end, i) => describePiece(line[i], end))))
    for (let kerb = 0; kerb < this.kerbs.length; kerb += numbersPerKerb) this.sortIn(kerb)
    this.flights = Float32Array.from(area.street.decks.filter(({ kind }) => kind === 'stairs').flatMap(({ sections }) => sections.slice(1).flatMap((high, i) => describeFlight(sections[i], high))))
  }

  /** Call once per picture with the place of the camera */
  follow({ x, z }: { x: number; z: number }) {
    this.place.from.x = x
    this.place.from.z = z
  }

  /** Metres of drawn snow above the ground, none on bridges and in trams */
  snowAt(level: number, x: number, z: number) {
    if (level > 0 || this.trams.heightAt(x, z) > -Infinity) return 0
    this.place.x = x
    this.place.z = z
    return this.snow.heightAt(this.place)
  }

  /** Metres above zero without snow; level as in PeopleState */
  height(level: number, x: number, z: number) {
    const tram = this.trams.heightAt(x, z)
    if (tram > -Infinity) return tram
    const base = this.floor.height(0, x, z)
    if (level === 0) return base + this.overKerb(x, z)
    const deck = this.floor.height(level, x, z)
    if (deck < base + 0.03) return base + this.overKerb(x, z)
    const tread = this.findTread(x, z)
    return tread > -Infinity ? tread : deck
  }

  private overKerb(x: number, z: number) {
    const near = this.cells.get(cellAt(x, z))
    if (!near) return 0
    let nearest = verge.width
    let aside = 0
    for (let i = 0; i < near.length; i++) {
      const k = near[i]
      const dx = x - this.kerbs[k]
      const dz = z - this.kerbs[k + 1]
      const along = dx * this.kerbs[k + 2] + dz * this.kerbs[k + 3]
      const beyond = Math.max(-along, along - this.kerbs[k + 4], 0)
      const side = dx * this.kerbs[k + 3] - dz * this.kerbs[k + 2]
      const distance = Math.hypot(side, beyond)
      if (distance >= nearest) continue
      nearest = distance
      aside = side < 0 ? -distance : distance
    }
    if (nearest === verge.width || aside < -curbHalf) return 0
    this.spot[0] = x
    this.spot[1] = z
    const top = kerbHeight(this.area, this.spot)
    if (aside < curbHalf) return top
    const inner = top - verge.below
    return inner + ((aside - curbHalf) / (verge.width - curbHalf)) * (verge.end - inner)
  }

  private findTread(x: number, z: number) {
    const f = this.flights
    for (let i = 0; i < f.length; i += numbersPerFlight) {
      const dx = x - f[i]
      const dz = z - f[i + 1]
      const along = dx * f[i + 2] + dz * f[i + 3]
      if (along < 0 || along > f[i + 4] || Math.abs(dx * f[i + 3] - dz * f[i + 2]) > f[i + 5]) continue
      return f[i + 6] + (f[i + 7] * (Math.min(Math.floor((along / f[i + 4]) * f[i + 8]), f[i + 8] - 1) + 1)) / f[i + 8] - treadBelow
    }
    return -Infinity
  }

  private sortIn(kerb: number) {
    const [x, z, wayX, wayZ, length] = this.kerbs.subarray(kerb, kerb + 5)
    const [endX, endZ] = [x + wayX * length, z + wayZ * length]
    for (let i = Math.floor((Math.min(x, endX) - verge.width) / cellSize); i <= Math.floor((Math.max(x, endX) + verge.width) / cellSize); i++) {
      for (let j = Math.floor((Math.min(z, endZ) - verge.width) / cellSize); j <= Math.floor((Math.max(z, endZ) + verge.width) / cellSize); j++) {
        const key = i * cellsAcross + j
        const list = this.cells.get(key)
        if (list) list.push(kerb)
        else this.cells.set(key, [kerb])
      }
    }
  }
}

function cellAt(x: number, z: number) {
  return Math.floor(x / cellSize) * cellsAcross + Math.floor(z / cellSize)
}

function describePiece([x, z]: Point2, [endX, endZ]: Point2) {
  const length = Math.max(Math.hypot(endX - x, endZ - z), 1e-6)
  return [x, z, (endX - x) / length, (endZ - z) / length, length, 0]
}

function describeFlight(low: number[], high: number[]) {
  const [fromX, fromZ, toX, toZ] = [(low[0] + low[2]) / 2, (low[1] + low[3]) / 2, (high[0] + high[2]) / 2, (high[1] + high[3]) / 2]
  const length = Math.hypot(toX - fromX, toZ - fromZ)
  const rise = high[4] - low[4]
  return [fromX, fromZ, (toX - fromX) / length, (toZ - fromZ) / length, length, Math.hypot(low[2] - low[0], low[3] - low[1]) / 2 + 0.1, low[4], rise, Math.max(Math.round(rise / stepRise), 1)]
}
