import type { Area, Building, Point2 } from '../world/area'
import { facadeStyles } from '../world/facade-styles'
import { findUnevenness } from './find-unevenness'
import type { SnowPlan, SnowSheet } from './snow-sheet'
import type { WeatherStores } from './weather-stores'

/** The round edge of the snow, from the roof out over the eaves and down: metres in from the eaves, metres out per metre of snow and share of its height */
const lip = [{ from: 1.1, out: 0, rise: 0 }, { from: 0.9, out: 0, rise: 0.75 }, { from: 0.45, out: 0, rise: 1 }, { from: 0.02, out: 0.1, rise: 0.95 }, { from: 0, out: 0.55, rise: 0.6 }, { from: 0, out: 0.62, rise: 0.15 }, { from: 0, out: 0.2, rise: -0.2 }, { from: 0, out: 0, rise: 0 }]
/** Metres between two cross-sections, and of the pieces that are made at once */
const step = 0.6
const longest = 9
/** Metres of snow from which it has an edge, and the most */
const least = 0.05
const most = 0.4
/** Unevenness above which a piece of the edge has broken off */
const broken = 1.22

/** Part of an eaves: its ends, the way out at both, longer at corners so that the snow of two sides meets, world height, rise of the roof per metre, metres the cornice stands out and how far its edge lies below the wall top */
interface Eave { from: Point2; to: Point2; outs: [Point2, Point2]; y: number; rise: number; ledge: number; drop: number }

/** Snow that hangs over the eaves of houses with pitched roofs, until it slides off */
export function planEavesSnow(area: Area): SnowPlan[] {
  return area.buildings.filter(({ hipped }, index) => hipped && !area.street.replaced.includes(index)).flatMap(findEaves).map((eave) => ({ x: (eave.from[0] + eave.to[0]) / 2, z: (eave.from[1] + eave.to[1]) / 2, create: ({ stores }) => createLip({ eave, stores }) }))
}

/** Stretches of the outline that no other house covers */
function findEaves(building: Building): Eave[] {
  const { rings, roof, design, style, town } = building
  const y = findRoofFoot(building)
  const drop = town ? -town.roof.start : 0
  const eaves = town?.roof.lines.find(({ slope }) => slope)
  const ledge = eaves?.slope ? drop / eaves.slope : design.cornice?.depth ?? facadeStyles[style].cornice
  return rings.flatMap(({ points, party }) => {
    const sides = [1, -1].map((sign) => points.map((_, i) => findRise({ roof, points, i, sign })))
    const hits = sides.map((rises) => rises.filter((rise) => rise !== undefined).length)
    const [rises, sign] = hits[0] >= hits[1] ? [sides[0], -1] : [sides[1], 1]
    return points.flatMap((a, i) => {
      const b = points[(i + 1) % points.length]
      const long = Math.hypot(b[0] - a[0], b[1] - a[1])
      const rise = rises[i]
      if (party[i] > 0 || long < 2 || rise === undefined) return []
      const count = Math.ceil(long / longest)
      const [first, last] = [findCorner({ points, i, sign }), findCorner({ points, i: (i + 1) % points.length, sign })]
      const straight = findNormal({ points, i, sign })
      return Array.from({ length: count }, (_, k): Eave => ({ from: mix({ a, b, share: k / count }), to: mix({ a, b, share: (k + 1) / count }), outs: [k ? straight : first, k < count - 1 ? straight : last], y, rise, ledge, drop }))
    })
  })
}

function createLip({ eave: { from, to, outs, y, rise, ledge, drop }, stores: { depths } }: { eave: Eave; stores: WeatherStores }): SnowSheet | undefined {
  if (depths.pitchedRoof < least) return
  const count = Math.max(Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / step), 1)
  const rows = Array.from({ length: count + 1 }, (_, i) => {
    const [x, z] = mix({ a: from, b: to, share: i / count })
    const [outX, outZ] = mix({ a: outs[0], b: outs[1], share: i / count })
    const uneven = findUnevenness({ x: x * 1.7, z: z * 1.7 })
    const metres = uneven > broken ? 0 : Math.min(depths.pitchedRoof * (1 + uneven * 0.15), most)
    return lip.map(({ from: inside, out, rise: share }) => {
      const base = inside > 0.1 ? -inside : ledge
      return { x: x + outX * base, y: y + rise * Math.max(-base, 0) - (inside > 0.1 ? 0 : drop), z: z + outZ * base, outX: outX * out * metres, outZ: outZ * out * metres, up: share * metres, blend: 0 }
    })
  })
  return { rows, soil: rows.map(() => 0), isOnGround: false }
}

/** World height of the lowest edge of the roof, as in create-buildings.ts */
function findRoofFoot({ groundTop, height, levels, style, design, town }: Building) {
  if (town) return groundTop + height
  return groundTop + Math.max(height, (design.proportions?.plinth ?? facadeStyles[style].plinth) + 2.2) + (levels > 2 ? 0.33 : 0.13)
}

/** Height of the roof a metre to one side of the middle of an edge; undefined where there is no roof */
function findRise({ roof, points, i, sign }: { roof: number[]; points: Point2[]; i: number; sign: number }) {
  const [a, b] = [points[i], points[(i + 1) % points.length]]
  const [x, z] = findNormal({ points, i, sign })
  return findRoofHeight({ roof, x: (a[0] + b[0]) / 2 + x, z: (a[1] + b[1]) / 2 + z })
}

function findRoofHeight({ roof, x, z }: { roof: number[]; x: number; z: number }) {
  for (let i = 0; i < roof.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = roof.slice(i, i + 9)
    const size = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
    const a = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / size
    const b = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / size
    if (a >= 0 && b >= 0 && a + b <= 1) return a * ay + b * by + (1 - a - b) * cy
  }
}

/** Way out at a corner that lies one metre from both edges, less far at sharp ones */
function findCorner({ points, i, sign }: { points: Point2[]; i: number; sign: number }): Point2 {
  const [ax, az] = findNormal({ points, i: (i + points.length - 1) % points.length, sign })
  const [bx, bz] = findNormal({ points, i, sign })
  const size = Math.max(1 + ax * bx + az * bz, 0.5)
  return [(ax + bx) / size, (az + bz) / size]
}

function findNormal({ points, i, sign }: { points: Point2[]; i: number; sign: number }): Point2 {
  const [a, b] = [points[i], points[(i + 1) % points.length]]
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  return [((b[1] - a[1]) / long) * sign, ((a[0] - b[0]) / long) * sign]
}

function mix({ a, b, share }: { a: Point2; b: Point2; share: number }): Point2 {
  return [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share]
}
