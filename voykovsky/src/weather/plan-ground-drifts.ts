import { MathUtils } from 'three/webgpu'
import type { Area, Building, Point2 } from '../world/area'
import { groundHeight } from '../world/ground-height'
import { findUnevenness } from './find-unevenness'
import { findWallGap } from './find-wall-gap'
import { heapDrifts, type Melted } from './heap-drifts'
import { listWalls, type Wall } from './list-walls'
import { planRidges, type RidgeRow } from './plan-ridges'
import { ridgeEnd } from './ridge-end'
import type { SnowPlan } from './snow-sheet'
import type { WeatherStores } from './weather-stores'

/** Lumpy banks that ploughs leave on the kerb, from the lawn or pavement behind it to the road; both sides run out flat */
const bank: RidgeRow[] = [
  { aside: -1.6, lift: 0, rise: -0.2, soil: 0 }, { aside: -1.35, lift: 0, rise: 0.02, soil: 0 }, { aside: -1.1, lift: 0, rise: 0.1, soil: 0 }, { aside: -0.85, lift: 0, rise: 0.32, soil: 0.01 }, { aside: -0.6, lift: 0.03, rise: 0.72, soil: 0.02 }, { aside: -0.36, lift: 0.08, rise: 1.15, soil: 0.04 }, { aside: -0.14, lift: 0.14, rise: 1.4, soil: 0.07 },
  { aside: 0.11, lift: 0.14, rise: 1.35, soil: 0.12 }, { aside: 0.28, lift: 0.05, rise: 1.15, soil: 0.18 }, { aside: 0.44, lift: 0, rise: 0.72, soil: 0.24 }, { aside: 0.6, lift: 0, rise: 0.34, soil: 0.28 }, { aside: 0.78, lift: 0, rise: 0.12, soil: 0.3 }, { aside: 0.98, lift: 0, rise: 0.02, soil: 0.3 }, { aside: 1.2, lift: 0, rise: -0.2, soil: 0.3 },
]
/** Heaps that shovels and small ploughs throw beside paths, drives and yards, with the cleared ground on the right */
const shovelled: RidgeRow[] = [
  { aside: -1.25, lift: 0, rise: -0.2, soil: 0.17 }, { aside: -1.05, lift: 0, rise: 0.04, soil: 0.18 }, { aside: -0.85, lift: 0, rise: 0.3, soil: 0.21 }, { aside: -0.62, lift: 0, rise: 0.8, soil: 0.24 }, { aside: -0.4, lift: 0, rise: 1.25, soil: 0.25 }, { aside: -0.18, lift: 0, rise: 1.5, soil: 0.28 },
  { aside: 0.05, lift: 0, rise: 1.45, soil: 0.32 }, { aside: 0.24, lift: 0, rise: 1.1, soil: 0.38 }, { aside: 0.4, lift: 0, rise: 0.6, soil: 0.43 }, { aside: 0.55, lift: 0, rise: 0.2, soil: 0.47 }, { aside: 0.7, lift: 0, rise: 0.02, soil: 0.48 }, { aside: 0.85, lift: 0, rise: -0.2, soil: 0.48 },
]
/** Dirty snow and salt that ploughs and wheels throw to the barrier between the directions of the avenue, under it and on both sides */
const thrown: RidgeRow[] = [
  { aside: -0.95, lift: 0, rise: -0.2, soil: 0.44 }, { aside: -0.76, lift: 0, rise: 0.03, soil: 0.44 }, { aside: -0.58, lift: 0, rise: 0.24, soil: 0.42 }, { aside: -0.38, lift: 0, rise: 0.62, soil: 0.38 }, { aside: -0.18, lift: 0, rise: 0.92, soil: 0.34 },
  { aside: 0.02, lift: 0, rise: 1, soil: 0.33 }, { aside: 0.2, lift: 0, rise: 0.9, soil: 0.34 }, { aside: 0.4, lift: 0, rise: 0.58, soil: 0.38 }, { aside: 0.6, lift: 0, rise: 0.22, soil: 0.42 }, { aside: 0.78, lift: 0, rise: 0.03, soil: 0.44 }, { aside: 0.97, lift: 0, rise: -0.2, soil: 0.44 },
]
/** Metres over which a bank gets lower towards the end of its kerb, and what is left of it there */
const fading = { reach: 11, least: 0.22 }
/** Snow blown against a wall, which lies to the right of the line */
const blown: RidgeRow[] = [
  { aside: 0.05, lift: 0, rise: 2.1, soil: 0 }, { aside: -0.06, lift: 0, rise: 2, soil: 0 }, { aside: -0.13, lift: 0, rise: 1.86, soil: 0 }, { aside: -0.21, lift: 0, rise: 1.68, soil: 0 }, { aside: -0.3, lift: 0, rise: 1.45, soil: 0 }, { aside: -0.41, lift: 0, rise: 1.16, soil: 0 }, { aside: -0.56, lift: 0, rise: 0.82, soil: 0 }, { aside: -0.8, lift: 0, rise: 0.42, soil: 0 }, { aside: -1.1, lift: 0, rise: 0.15, soil: 0 }, { aside: -1.4, lift: 0, rise: 0.03, soil: 0 }, { aside: -1.7, lift: 0, rise: -0.2, soil: 0 },
]
/** Crumbled snow that slid off a pitched roof: a ridge below the eaves, away from the wall */
const fallen: RidgeRow[] = [
  { aside: -0.1, lift: 0, rise: -0.2, soil: 0.01 }, { aside: -0.25, lift: 0, rise: 0.25, soil: 0.01 }, { aside: -0.5, lift: 0, rise: 0.75, soil: 0.02 }, { aside: -0.8, lift: 0, rise: 1.15, soil: 0.03 }, { aside: -1.1, lift: 0, rise: 1.05, soil: 0.03 }, { aside: -1.45, lift: 0, rise: 0.55, soil: 0.02 }, { aside: -1.8, lift: 0, rise: 0.2, soil: 0.02 }, { aside: -2.2, lift: 0, rise: 0.03, soil: 0.01 }, { aside: -2.5, lift: 0, rise: -0.2, soil: 0.01 },
]
/** Metres in front of a wall that are surely not below its eaves in the coarse shelter map */
const eaves = 1.2
/** Closeness of the lumps of blown snow, which wind makes smooth */
const smooth = 0.3
/** Snow caught by a fence */
const caught: RidgeRow[] = [
  { aside: -1.25, lift: 0, rise: -0.2, soil: 0 }, { aside: -1, lift: 0, rise: 0.03, soil: 0 }, { aside: -0.7, lift: 0, rise: 0.22, soil: 0 }, { aside: -0.4, lift: 0, rise: 0.7, soil: 0 }, { aside: 0, lift: 0, rise: 1.35, soil: 0 },
  { aside: 0.32, lift: 0, rise: 0.9, soil: 0 }, { aside: 0.58, lift: 0, rise: 0.35, soil: 0 }, { aside: 0.85, lift: 0, rise: 0.06, soil: 0 }, { aside: 1.15, lift: 0, rise: -0.2, soil: 0 },
]
/** Metres that people keep free at crossings and doors, and the metres over which snow begins beside them */
const free = { crossing: 1.9, door: 1.5, passage: 2.6, edge: 0.9 }
/** Width of the squares in which places are looked up */
const square = 8

/** Banks along kerbs and snow against walls and fences */
export function planGroundDrifts({ area, footprints }: { area: Area; footprints: Point2[][] }): SnowPlan[] {
  const heightAt = ([x, z]: Point2) => groundHeight({ area, x, z })
  // a bank runs out where its kerb ends and no other one goes on
  const ends = area.curbs.flatMap((points) => [points[0], points[points.length - 1]])
  const fades = ends.filter(([x, z]) => ends.filter(([u, w]) => Math.hypot(u - x, w - z) < 0.3).length < 2)
  const lonely = sort(fades.map((place) => ({ place, reach: 0.1 })))
  const crossings = sort(area.street.ramps.map((place) => ({ place, reach: free.crossing })))
  // tyres and doors leave less room for a bank beside a parked car
  const cars = sort(footprints.map(([a, , c]) => ({ place: [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], reach: 2.4 })))
  const doors = sort(area.buildings.flatMap(findOpenings).concat(area.passages.flatMap((passage) => passage.ends.map((end) => ({ place: along({ building: area.buildings[passage.building], ring: end.ring, edge: end.edge, at: (end.at[0] + end.at[1]) / 2 }), reach: free.passage })))))
  const walls = listWalls(area)
  const alongWalls = ({ walls, rows, grain }: { walls: Wall[]; rows: RidgeRow[]; grain?: number }) => walls.flatMap(({ from, to }) => planRidges({ points: [from, to], rows, grain, eaves, heightAt, amount: (place) => findRoom({ spots: doors, place }) }))
  return [
    ...heapDrifts({ metres: findBank, isBank: true, plans: area.curbs.flatMap((points) => planRidges({ points, rows: bank, heightAt, amount: (place) => (0.34 + 0.66 * findRoom({ spots: cars, place })) * findFading({ ends: fades, place }), pastAt: (place) => (1 - Math.min(findRoom({ spots: lonely, place }), findRoom({ spots: crossings, place }))) * ridgeEnd.reach })) }),
    ...heapDrifts({ metres: findBank, isBank: true, plans: (area.heaps ?? []).flatMap((points) => planRidges({ points, rows: shovelled, grain: smooth, heightAt, amount: (place) => findMound(place) * findRoom({ spots: cars, place }) * findRoom({ spots: doors, place }) * findFading({ ends: [points[0], points[points.length - 1]], place, reach: 3 }) })) }),
    ...heapDrifts({ metres: findBank, isBank: true, plans: area.medians.flatMap((points) => planRidges({ points, rows: thrown, heightAt, amount: (place) => findFading({ ends: [points[0], points[points.length - 1]], place }) })) }),
    ...heapDrifts({ metres: findBlown, meltedAt: findMelted, plans: alongWalls({ walls: walls.filter(({ isWarm }) => isWarm), rows: blown, grain: smooth }) }),
    ...heapDrifts({ metres: findBlown, plans: alongWalls({ walls: walls.filter(({ isWarm }) => !isWarm), rows: blown, grain: smooth }) }),
    ...heapDrifts({ metres: findFallen, isCarted: true, isBank: true, plans: alongWalls({ walls: walls.filter(({ building }) => building.hipped), rows: fallen }) }),
    ...heapDrifts({ metres: findCaught, plans: area.street.barriers.filter(({ onDeck }) => !onDeck).flatMap(({ points }) => planRidges({ points, rows: caught, heightAt, amount: (place) => findRoom({ spots: crossings, place }) })) }),
  ]
}

/** Share of a bank that is left near an end of its kerb, 1 far from all of them */
function findFading({ ends, place: [x, z], reach = fading.reach }: { ends: Point2[]; place: Point2; reach?: number }) {
  const away = Math.min(...ends.map(([u, w]) => Math.hypot(u - x, w - z)))
  return MathUtils.lerp(fading.least, 1, MathUtils.smoothstep(away, 0, reach))
}

/** Share of a shovelled heap at a place: mounds some metres long with low snow between them, as every shovel threw it somewhere else */
function findMound([x, z]: Point2) {
  return MathUtils.lerp(0.3, 1.15, MathUtils.smoothstep(findUnevenness({ x: x * 0.3, z: z * 0.3 }), 0.55, 1.15))
}

/** Rows of banks reach 1.4 per metre */
function findBank({ bank: height }: WeatherStores) {
  return height / 1.4
}

/** What wind adds at walls to the snow that fell there, and at fences */
function findBlown({ depths }: WeatherStores) {
  return Math.min(depths.openGround * 0.3, 0.16)
}

/** The gap at a heated wall, for a row of blown snow */
function findMelted({ stores, row }: { stores: WeatherStores; row: number }): Melted {
  const { width, left, bare } = findWallGap(stores)
  const away = MathUtils.smoothstep(-blown[row].aside, width * 0.35, width * 1.7)
  return { kept: MathUtils.lerp(left, 1, away), bare: bare * (1 - MathUtils.smoothstep(away, 0, 0.35)) }
}

/** What slid off pitched roofs, pressed together by the fall */
function findFallen({ slid }: WeatherStores) {
  return Math.min(slid.pitchedRoof * 0.9, 0.7)
}

function findCaught({ depths }: WeatherStores) {
  return Math.min(depths.openGround * 0.35, 0.2)
}

interface Spot { place: Point2; reach: number }

function findOpenings(building: Building): Spot[] {
  return [...building.doors, ...building.shops].map((spot) => ({ place: along({ building, ...spot }), reach: free.door }))
}

function along({ building, ring, edge, at }: { building: Building; ring: number; edge: number; at: number }): Point2 {
  const { points } = building.rings[ring]
  const [[x, z], [u, w]] = [points[edge], points[(edge + 1) % points.length]]
  const share = at / (Math.hypot(u - x, w - z) || 1)
  return [x + (u - x) * share, z + (w - z) * share]
}

function sort(spots: Spot[]) {
  const squares = new Map<string, Spot[]>()
  for (const spot of spots) {
    const key = findSquare(spot.place)
    squares.set(key, [...(squares.get(key) ?? []), spot])
  }
  return squares
}

/** 0 at the middle of a place that stays free, 1 beside all of them */
function findRoom({ spots, place: [x, z] }: { spots: Map<string, Spot[]>; place: Point2 }) {
  let room = 1
  for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) for (const { place, reach } of spots.get(findSquare([x + i * square, z + j * square])) ?? []) {
    room = Math.min(room, Math.max((Math.hypot(place[0] - x, place[1] - z) - reach) / free.edge, 0))
  }
  return room
}

function findSquare([x, z]: Point2) {
  return `${Math.floor(x / square)},${Math.floor(z / square)}`
}
