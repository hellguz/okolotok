import { Vector3 } from 'three/webgpu'
import { Face } from '../geometry/face'
import type { Area, RoadSignKind } from '../world/area'
import { groundHeight } from '../world/ground-height'
import type { Ledge } from './find-ledges'

/** Metres: half of the thickness that the two plates of a sign and the rail between them have together, and how high above the foot of its post a sign ends */
const plate = { half: 0.04, top: 3.05 }
/** Signs that a photo shows higher, see add-road-signs.ts */
const tops: Partial<Record<RoadSignKind, number>> = { parking: 3.8 }
/** Half the length in metres of the top edge that carries snow, short on round plates and on triangles that point up, and how far below the top of the plate it lies */
const edges: Record<RoadSignKind, { half: number; below: number }> = {
  crossing: { half: 0.35, below: 0 }, bus: { half: 0.35, below: 0 }, parking: { half: 0.34, below: 0.01 }, 'living-zone-end': { half: 0.34, below: 0.01 }, 'give-way': { half: 0.32, below: 0.05 },
  'no-stopping': { half: 0.13, below: 0.03 }, 'no-entry': { half: 0.13, below: 0.03 }, 'speed-60': { half: 0.13, below: 0.03 }, 'speed-80': { half: 0.13, below: 0.03 }, 'bump-ahead': { half: 0.05, below: 0.09 },
  'pedestrian-zone': { half: 0.33, below: 0.01 }, 'pedestrian-zone-end': { half: 0.33, below: 0.01 }, 'zone-30': { half: 0.33, below: 0.01 }, 'one-way': { half: 0.33, below: 0.01 }, 'german-crossing': { half: 0.33, below: 0.01 }, 'calm-zone': { half: 0.33, below: 0.01 }, 'german-parking': { half: 0.33, below: 0.01 },
  footpath: { half: 0.13, below: 0.03 }, 'shared-path': { half: 0.13, below: 0.03 }, 'no-vehicles': { half: 0.13, below: 0.03 }, 'limited-stopping': { half: 0.13, below: 0.03 }, 'german-stop': { half: 0.13, below: 0.03 }, 'priority-road': { half: 0.03, below: 0.03 }, stop: { half: 0.14, below: 0.01 },
  'no-stopping-left': { half: 0.13, below: 0.03 }, 'no-stopping-right': { half: 0.13, below: 0.03 }, 'no-stopping-both': { half: 0.13, below: 0.03 }, 'limited-stopping-left': { half: 0.13, below: 0.03 }, 'limited-stopping-right': { half: 0.13, below: 0.03 }, 'limited-stopping-both': { half: 0.13, below: 0.03 }, 'speed-30': { half: 0.13, below: 0.03 }, 'speed-20': { half: 0.13, below: 0.03 }, 'taxi-stand': { half: 0.13, below: 0.03 }, 'dead-end': { half: 0.33, below: 0.01 }, 'calm-zone-end': { half: 0.33, below: 0.01 }, 'straight-only': { half: 0.13, below: 0.03 }, 'right-only': { half: 0.13, below: 0.03 }, 'keep-right': { half: 0.13, below: 0.03 }, 'straight-or-right': { half: 0.13, below: 0.03 }, 'bus-lane': { half: 0.13, below: 0.03 }, 'cycle-track': { half: 0.13, below: 0.03 }, 'signals-ahead': { half: 0.05, below: 0.09 }, 'pedestrians-warning': { half: 0.05, below: 0.09 }, 'cycles-free': { half: 0.33, below: 0.01 }, 'fire-access': { half: 0.33, below: 0.01 }, 'monday-morning': { half: 0.33, below: 0.01 }, 'ticket-only': { half: 0.33, below: 0.01 }, 'residents': { half: 0.33, below: 0.01 }, 'half-hour': { half: 0.33, below: 0.01 }, 'taxi-free': { half: 0.33, below: 0.01 },
  'one-way-ahead': { half: 0.33, below: 0.01 }, 'pedestrian-area': { half: 0.33, below: 0.01 }, 'paid-parking': { half: 0.33, below: 0.01 }, 'tow-away': { half: 0.33, below: 0.01 },
}
/** Pipes that are thinner, shorter or steeper than this carry no visible snow; metres, and rise per metre */
const pipe = { radius: 0.02, length: 0.25, rise: 0.3 }
/** Half the width of the upper side of a pipe on which snow lies, and how high above the middle that begins, as shares of the radius */
const back = { half: 0.75, rise: 0.66 }

/** Tops that have no flat quad of their own to be found by: the upper edges of road signs and the backs of level gas pipes */
export function listThinTops(area: Area): Ledge[] {
  return [...area.signs.map(([kind, x, z, angle, top]) => createSignTop({ area, kind, x, z, angle, top })), ...listPipes(area)]
}

function createSignTop({ area, kind, x, z, angle, top = tops[kind] ?? plate.top }: { area: Area; kind: RoadSignKind; x: number; z: number; angle: number; top?: number }): Ledge {
  const { half, below } = edges[kind]
  const middle = new Vector3(x, groundHeight({ area, x, z }) + top - below, z)
  const along = new Vector3(Math.cos(angle) * half, 0, -Math.sin(angle) * half)
  return createLedge({ from: middle.clone().sub(along), to: middle.add(along), half: plate.half })
}

function listPipes({ buildings, street: { replaced } }: Area): Ledge[] {
  return buildings.flatMap(({ rings, details = [] }, index) => replaced.includes(index) ? [] : details.flatMap(({ ring, edge, items }) => {
    const { points } = rings[ring]
    const [[toX, toZ], [fromX, fromZ]] = [points[edge], points[(edge + 1) % points.length]]
    const face = new Face({ from: new Vector3(fromX, 0, fromZ), to: new Vector3(toX, 0, toZ) })
    return items.flatMap((item) => item.kind === 'pipe' ? listRuns({ spots: item.path.map(([u, y, d]) => face.point(u, y, d)), radius: item.radius }) : [])
  }))
}

/** The level pieces of a pipe */
function listRuns({ spots, radius }: { spots: Vector3[]; radius: number }): Ledge[] {
  if (radius < pipe.radius) return []
  return spots.slice(1).flatMap((to, i) => {
    const from = spots[i]
    const length = Math.hypot(to.x - from.x, to.z - from.z)
    if (length < pipe.length || Math.abs(to.y - from.y) > length * pipe.rise) return []
    const lift = new Vector3(0, radius * back.rise, 0)
    return [createLedge({ from: from.clone().add(lift), to: to.clone().add(lift), half: radius * back.half })]
  })
}

/** Counter-clockwise from above */
function createLedge({ from, to, half }: { from: Vector3; to: Vector3; half: number }): Ledge {
  const aside = new Vector3(from.z - to.z, 0, to.x - from.x).setLength(half)
  return [from.clone().add(aside), to.clone().add(aside), to.clone().sub(aside), from.clone().sub(aside)]
}
