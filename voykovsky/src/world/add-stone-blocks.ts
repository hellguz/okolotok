import { Color } from 'three/webgpu'
import type { Face } from '../geometry/face'
import type { MeshBuilder } from '../geometry/mesh-builder'
import { scatter } from './scatter'

const height = 0.52
/** Every block has its own tone */
const tint = new Color()
const [gap, bevel, proud] = [0.02, 0.035, 0.05]

/** Pier of rough blocks standing out of the wall, long and short in turn; edge says which side of the pier ends at an opening */
export function addStoneBlocks({ builder, face, rect: [u0, u1, y0, y1], edge, colour }: { builder: MeshBuilder; face: Face; rect: number[]; edge: 'left' | 'right'; colour: Color }) {
  const rows = Math.max(Math.round((y1 - y0) / height), 1)
  const tall = (y1 - y0) / rows
  for (let row = 0; row < rows; row++) {
    const short = row % 2 ? Math.min(0.14, (u1 - u0) * 0.25) : 0
    const [a, b] = edge === 'right' ? [u0, u1 - short] : [u0 + short, u1]
    // every other row runs on into the next bay, as in a bonded wall
    const joint = row % 2 ? -bevel : gap
    addBlock({ builder, face, rect: [a + (edge === 'left' ? gap : joint), b - (edge === 'right' ? gap : joint), y0 + row * tall + gap, y0 + (row + 1) * tall - gap], colour })
  }
}

/** Block with slanting edges */
function addBlock({ builder, face, rect: [u0, u1, y0, y1], colour }: { builder: MeshBuilder; face: Face; rect: number[]; colour: Color }) {
  const foot = [face.point(u0, y0, 0), face.point(u1, y0, 0), face.point(u1, y1, 0), face.point(u0, y1, 0)]
  const top = [face.point(u0 + bevel, y0 + bevel, proud), face.point(u1 - bevel, y0 + bevel, proud), face.point(u1 - bevel, y1 - bevel, proud), face.point(u0 + bevel, y1 - bevel, proud)]
  tint.copy(colour).multiplyScalar(0.9 + scatter(top[0].x + top[0].z * 0.37 + y0 * 1.7, 3) * 0.2)
  builder.quad(top[0], top[1], top[2], top[3], [u0, y0, u1, y1], tint)
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4
    builder.quad(foot[i], foot[next], top[next], top[i], [0, 0, i % 2 ? y1 - y0 : u1 - u0, 0.08], tint)
  }
}
