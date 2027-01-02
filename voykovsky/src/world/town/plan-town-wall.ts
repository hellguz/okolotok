import { groundAt } from '../ground-at'
import { scatter } from '../scatter'
import { findStreetLevel } from './find-street-level'
import type { TownHole, TownJob } from './town-job'

/** Least wall between a hole and the next one, and between a hole and the level above */
const [pier, lintel] = [0.4, 0.22]
/** Rise of one step and the most that a door stands above the pavement; higher ground floors have stairs inside */
const doorRise = 0.36
const gateWidth = 2.7
/** Storeys lower than this have small windows under their ceiling */
const lowStorey = 2.6

/** Openings of all levels, one per axis */
export function planTownWall(job: TownJob): TownHole[] {
  const { plan: { axes, ground }, floors, lower, building: { id }, face } = job
  if (!axes) return []
  const bay = face.length / axes
  return floors.slice(1).flatMap((ceiling, level) => Array.from({ length: axes }).flatMap((_, axis): TownHole[] => {
    const middle = (axis + 0.5) * bay
    const street = lower && findStreetLevel({ floors, lower, ground: groundAt(job, middle) })
    const seed = scatter(id % 9973, (level - lower) * 31 + axis + Math.round(face.origin.x + face.origin.z) * 7)
    const spot = { job, middle, bay, seed, level }
    // a door, gate or shop of the street level reaches down through the storey below
    if (level < street) return 'WB'.includes(ground[axis]) ? planCellarWindow({ ...spot, ceiling }) : []
    const letter = level > street ? 'W' : ground[axis]
    if (letter === 'W') return ceiling - floors[level] < lowStorey ? planCellarWindow({ ...spot, ceiling }) : planWindow({ ...spot, head: ceiling - lintel })
    if (letter === 'D') return planDoor(spot)
    if (letter === 'G') return planGate(spot)
    if (letter === 'S' || letter === 'E') return planShop({ ...spot, isEntry: letter === 'E' })
    return []
  }))
}

interface Spot { job: TownJob; middle: number; bay: number; seed: number; level: number }

function planWindow({ job: { town, floors, lower, plan }, middle, bay, seed, level, head }: Spot & { head: number }): TownHole[] {
  const [width, height, sill] = town.window
  // top floors of old houses have lower windows
  const share = level - lower > 1 && town.floors[level - lower] < town.floors[level - lower - 1] ? 0.85 : 1
  const half = Math.min(width, bay - pier) / 2
  const y0 = floors[level] + (town.style === 'outbuilding' ? 1.15 : sill)
  const y1 = Math.min(y0 + (town.style === 'outbuilding' ? 0.8 : height * share), head)
  if (half < 0.25 || y1 - y0 < 0.4) return []
  const isBig = town.style === 'modern' && plan.kind === 'street'
  return [{ kind: 'window', level, rect: [middle - half, middle + half, isBig ? floors[level] + 0.12 : y0, y1], rise: 0, seed }]
}

/** Small window of a storey that lies partly in the ground */
function planCellarWindow({ job, middle, bay, seed, level, ceiling }: Spot & { ceiling: number }): TownHole[] {
  const { floors, town: { window: [width] } } = job
  const half = Math.min(width, bay - pier) / 2
  const y0 = Math.max(groundAt(job, middle - half), groundAt(job, middle + half), floors[level]) + 0.35
  const y1 = Math.min(ceiling - lintel, y0 + 1.3)
  if (half < 0.25 || y1 - y0 < 0.45) return []
  return [{ kind: 'window', level, rect: [middle - half, middle + half, y0, y1], rise: 0, seed }]
}

function planDoor({ job, middle, bay, seed, level }: Spot): TownHole[] {
  const { town, floors } = job
  const [ground, half] = [groundAt(job, middle), Math.min(town.style === 'gruenderzeit' ? 1.5 : town.style === 'classicist' ? 1.25 : 1.08, bay - pier) / 2]
  const y0 = ground + Math.min(Math.max(floors[level] - ground, 0.04), doorRise)
  const heads = floors[level] + town.window[2] + town.window[1]
  const y1 = Math.min(Math.max(heads, y0 + 2.25), y0 + 3.2, floors[level + 1] - 0.25)
  return [{ kind: 'door', level, rect: [middle - half, middle + half, y0, y1], rise: town.door.isArched ? half * 0.8 : 0, seed }]
}

function planGate({ job, middle, bay, seed, level }: Spot): TownHole[] {
  const { town, floors } = job
  const half = Math.min(gateWidth, bay - 0.35) / 2
  const y0 = Math.min(groundAt(job, middle - half), groundAt(job, middle + half)) - 0.05
  const y1 = Math.min(y0 + (town.style === 'outbuilding' ? 2.35 : 3.2), floors[level + 1] - 0.3)
  return [{ kind: 'gate', level, rect: [middle - half, middle + half, y0, y1], rise: town.style === 'outbuilding' ? 0 : half * 0.7, seed }]
}

function planShop({ job, middle, bay, seed, level, isEntry }: Spot & { isEntry: boolean }): TownHole[] {
  const { town, floors } = job
  const ground = groundAt(job, middle)
  const isModern = town.style === 'modern'
  const half = (bay - (isModern ? 0.3 : 0.55)) / 2
  const y1 = Math.min(floors[level + 1] - (isModern ? 0.6 : 0.78), ground + 3.1)
  return [{ kind: isEntry ? 'entry' : 'shop', level, rect: [middle - half, middle + half, ground + (isEntry ? 0.03 : isModern ? 0.12 : 0.5), y1], rise: 0, seed }]
}
