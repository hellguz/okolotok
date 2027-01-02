import { Color, Vector3 } from 'three/webgpu'
import { roadSignCells, roadSignGrid, type RoadSignCell } from '../../materials/road-sign-cells'
import type { Area, RoadSignKind } from '../area'
import { groundHeight } from '../ground-height'
import type { StreetParts } from './street-parts'

const grey = new Color('#6f7476')
const plain = new Color('#ffffff')
const up = new Vector3(0, 1, 0)

/** What the rear of a plate shows; square plates carry their picture on both sides */
const backs: Record<RoadSignKind, RoadSignCell> = { crossing: 'crossing', bus: 'bus', 'no-stopping': 'round-back', 'no-entry': 'round-back', 'give-way': 'triangle-back', 'speed-60': 'round-back', 'speed-80': 'round-back', 'bump-ahead': 'warning-back', 'living-zone-end': 'square-back', parking: 'square-back',
  'pedestrian-zone': 'square-back', 'pedestrian-zone-end': 'square-back', footpath: 'round-back', 'shared-path': 'round-back', 'no-vehicles': 'round-back', 'limited-stopping': 'round-back', 'zone-30': 'square-back', 'one-way': 'half-back', 'german-crossing': 'square-back', 'german-stop': 'round-back', 'priority-road': 'diamond-back', stop: 'round-back', 'calm-zone': 'square-back', 'german-parking': 'square-back',
  'no-stopping-left': 'round-back', 'no-stopping-right': 'round-back', 'no-stopping-both': 'round-back', 'limited-stopping-left': 'round-back', 'limited-stopping-right': 'round-back', 'limited-stopping-both': 'round-back', 'speed-30': 'round-back', 'speed-20': 'round-back', 'taxi-stand': 'round-back', 'dead-end': 'square-back', 'calm-zone-end': 'square-back', 'straight-only': 'round-back', 'right-only': 'round-back', 'keep-right': 'round-back', 'straight-or-right': 'round-back', 'bus-lane': 'round-back', 'cycle-track': 'round-back', 'signals-ahead': 'warning-back', 'pedestrians-warning': 'warning-back', 'cycles-free': 'square-back', 'fire-access': 'square-back', 'monday-morning': 'square-back', 'ticket-only': 'square-back', 'residents': 'square-back', 'half-hour': 'square-back', 'taxi-free': 'square-back',
  'one-way-ahead': 'square-back', 'pedestrian-area': 'square-back', 'paid-parking': 'square-back', 'tow-away': 'square-back' }
/** Upper edge of the plate in metres where a photo shows it higher than usual (1036849873804595) */
const usualTop = 3.05
const tops: Partial<Record<RoadSignKind, number>> = { parking: 3.8 }
/** Half as high as wide, right below the sign */
const lowerPlates: Partial<Record<RoadSignKind, RoadSignCell>> = { parking: 'parallel-parking', 'pedestrian-zone': 'bikes-free', 'no-vehicles': 'deliveries-free' }

/** Plates that fill only the upper half of their cell */
const halfPlates = new Set<RoadSignKind>(['cycles-free', 'fire-access', 'monday-morning', 'ticket-only', 'residents', 'half-hour', 'taxi-free', 'tow-away'])

/** Plates on posts beside the roads */
export function addRoadSigns({ area, parts }: { area: Area; parts: StreetParts }) {
  const poles = poleTops(area)
  for (const [kind, x, z, angle, seenTop] of area.signs) {
    const foot = new Vector3(x, groundHeight({ area, x, z }), z)
    const top = seenTop ?? tops[kind] ?? usualTop
    const isHalf = halfPlates.has(kind)
    const lower = lowerPlates[kind]
    if (poles.get(`${x} ${z}`) === top) parts.at({ material: 'metal', x, z }).tube({ path: [foot, foot.clone().setY(foot.y + top)], radii: [0.03, 0.03], sides: 6, colour: grey })
    for (const [turn, name] of [[0, kind], [Math.PI, backs[kind]]] as const) {
      if (turn > 0 && hasSignBehind({ area, x, z, angle, top })) continue
      const facing = new Vector3(0, 0, 1).applyAxisAngle(up, angle + turn)
      const across = new Vector3().crossVectors(up, facing)
      const middle = foot.clone().addScaledVector(facing, 0.035)
      const [a, b, c, d] = cornersOf({ middle, across, low: top - (isHalf ? 0.35 : 0.7), high: top })
      parts.at({ material: 'roadSign', x, z }).quad(a, b, c, d, isHalf ? upperHalfOf(name) : uvOf(name), plain)
      if (!lower) continue
      const [e, f, g, h] = cornersOf({ middle, across, low: top - 1.07, high: top - 0.72 })
      parts.at({ material: 'roadSign', x, z }).quad(e, f, g, h, upperHalfOf(turn === 0 ? lower : 'square-back'), plain)
    }
  }
}

/** Whether another sign on the same pole covers the rear of this one */
function hasSignBehind({ area, x, z, angle, top }: { area: Area; x: number; z: number; angle: number; top: number }) {
  return area.signs.some(([, otherX, otherZ, otherAngle, otherTop]) => otherX === x && otherZ === z && otherTop === top && Math.cos(otherAngle - angle) < -0.9)
}

/** Height of the highest sign of every pole, by its place */
function poleTops(area: Area) {
  const highest = new Map<string, number>()
  for (const [kind, x, z, , seenTop] of area.signs) highest.set(`${x} ${z}`, Math.max(highest.get(`${x} ${z}`) ?? 0, seenTop ?? tops[kind] ?? usualTop))
  return highest
}

function upperHalfOf(name: RoadSignCell) {
  const [u0, v0, u1, v1] = uvOf(name)
  return [u0, (v0 + v1) / 2, u1, v1]
}

/** Corners of a plate from the lower left, seen from its front */
function cornersOf({ middle, across, low, high }: { middle: Vector3; across: Vector3; low: number; high: number }) {
  return [[-0.35, low], [0.35, low], [0.35, high], [-0.35, high]].map(([u, y]) => middle.clone().addScaledVector(across, u).setY(middle.y + y))
}

/** u0, v0, u1, v1 of a sign in the shared texture */
function uvOf(name: RoadSignCell) {
  const { columns, rows } = roadSignGrid
  const [column, row] = [roadSignCells[name] % columns, Math.floor(roadSignCells[name] / columns)]
  return [column / columns, 1 - (row + 1) / rows, (column + 1) / columns, 1 - row / rows]
}
