import { Vector3, type Color } from 'three/webgpu'
import type { MeshBuilder } from '../geometry/mesh-builder'
import type { Area } from './area'
import { groundHeight } from './ground-height'

const lift = 0.012

/** Lane arrow painted on the road; its kind is a value of the OSM turn:lanes tag, such as through or left;through */
export function addArrow({ area, builder, arrow: [x, z, dx, dz, kind], colour }: { area: Area; builder: MeshBuilder; arrow: Area['arrows'][number]; colour: Color }) {
  const spot = ([along, across]: number[]) => new Vector3(x + dx * along - dz * across, groundHeight({ area, x: x + dx * along, z: z + dz * along }) + lift, z + dz * along + dx * across)
  const directions = kind.split(';')
  const isStraight = directions.includes('through')
  const neck = isStraight ? 1 : 0.4
  addShape({ builder, corners: [[-2.5, 0.08], [neck, 0.08], [neck, -0.08], [-2.5, -0.08]].map(spot), colour })
  if (isStraight) addShape({ builder, corners: [[1, 0.35], [2.5, 0], [1, -0.35]].map(spot), colour })
  for (const direction of directions) {
    const side = direction.endsWith('left') ? -1 : direction.endsWith('right') ? 1 : 0
    if (side === 0) continue
    const start = isStraight ? -0.8 : 0.24
    // a bent stem and a head that points forwards and outwards
    addShape({ builder, corners: turn({ side, points: [[start, 0], [start + 0.7, 0.6], [start + 0.45, 0.72], [start - 0.4, 0]] }).map(spot), colour })
    addShape({ builder, corners: turn({ side, points: [[start + 0.95, 0.42], [start + 1.1, 1.15], [start - 0.05, 0.86]] }).map(spot), colour })
  }
}

/** Mirrors a shape that is drawn for a right turn */
function turn({ side, points }: { side: number; points: number[][] }) {
  return points.map(([along, across]) => [along, across * side])
}

function addShape({ builder, corners: [a, b, c, d], colour }: { builder: MeshBuilder; corners: Vector3[]; colour: Color }) {
  addUpwards({ builder, corners: [a, b, c], colour })
  if (d) addUpwards({ builder, corners: [a, c, d], colour })
}

function addUpwards({ builder, corners: [a, b, c], colour }: { builder: MeshBuilder; corners: Vector3[]; colour: Color }) {
  const isUp = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z) > 0
  builder.triangle(a, isUp ? b : c, isUp ? c : b, colour)
}
