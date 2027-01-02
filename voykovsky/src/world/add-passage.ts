import { Color, Vector3 } from 'three/webgpu'
import type { MeshBuilder } from '../geometry/mesh-builder'
import type { Area, Passage, Point2 } from './area'
import { findPassageCorners } from './find-passage-corners'
import { groundHeight } from './ground-height'

const ceilingColour = new Color('#e2e8ee')
const skirtingColour = new Color('#8b867d')
const skirting = 0.9

/** Side walls and ceiling of a way through a building; its floor is the ground */
export function addPassage({ area, builder, passage, wall }: { area: Area; builder: MeshBuilder; passage: Passage; wall: Color }) {
  const corners = findPassageCorners({ area, passage })
  const [a, b, c, d] = corners.map((spot) => above({ area, spot, height: passage.height }))
  builder.quad(a, b, c, d, [0, 0, a.distanceTo(b), b.distanceTo(c)], ceilingColour)
  for (const i of [1, 3]) {
    const [from, to] = [corners[i], corners[(i + 1) % 4]]
    addStrip({ area, builder, from, to, low: -1, high: skirting, colour: skirtingColour })
    addStrip({ area, builder, from, to, low: skirting, high: passage.height, colour: wall })
  }
}

function addStrip({ area, builder, from, to, low, high, colour }: { area: Area; builder: MeshBuilder; from: Point2; to: Point2; low: number; high: number; colour: Color }) {
  const [a, b, c, d] = [above({ area, spot: from, height: low }), above({ area, spot: to, height: low }), above({ area, spot: to, height: high }), above({ area, spot: from, height: high })]
  builder.quad(a, b, c, d, [0, low, a.distanceTo(b), high], colour)
}

function above({ area, spot: [x, z], height }: { area: Area; spot: Point2; height: number }) {
  return new Vector3(x, groundHeight({ area, x, z }) + height, z)
}
