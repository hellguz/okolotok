import type { Node } from 'three/webgpu'
import { dFdx, dFdy, exp2, floor, fract, hash, step, vec2 } from 'three/tsl'
import { mipBias } from './mip-bias'

/** Where a scan is read for one stone, the steps to the next pixel there, how the stone is mirrored, and its own brightness around 1 */
export interface LaidStones { st: Node<'vec2'>; across: Node<'vec2'>; down: Node<'vec2'>; flip: Node<'vec2'>; tone: Node<'float'> }

/** Lays every slab of a scan anew: each place gets any slab of the picture, mirrored or not, so that stains do not come back in rows. The joints of the picture have to lie on the edges of its cells; bond is the share of a slab by which even rows are shifted */
export function shuffleStones({ st, cells, bond = 0, flips = 1 }: { st: Node<'vec2'>; cells: Node<'vec2'>; bond?: number; /** 0 where mirrored stones would not meet */ flips?: Node<'float'> | number }): LaidStones {
  const at = st.mul(cells).toVar()
  const row = floor(at.y).toVar()
  const along = at.x.add(shiftOf({ row, bond })).toVar()
  const id = floor(along).add(row.mul(173)).add(50000).toVar()
  const [first, second, third, fourth] = [0, 100000, 200000, 300000].map((offset) => hash(id.add(offset)).toVar())
  const flip = vec2(step(0.5, first), step(0.5, second)).mul(-2).mul(flips).add(1).toVar()
  const inside = fract(vec2(along, at.y)).sub(0.5).mul(flip).add(0.5)
  const chosen = floor(vec2(third, fourth).mul(cells)).toVar()
  const place = vec2(chosen.x.add(inside.x).sub(shiftOf({ row: chosen.y, bond })), chosen.y.add(inside.y)).div(cells)
  const finer = exp2(mipBias)
  return { st: place, across: dFdx(st).mul(flip).mul(finer), down: dFdy(st).mul(flip).mul(finer), flip, tone: fract(first.mul(7).add(third.mul(13))).sub(0.5).mul(0.16).add(1) }
}

function shiftOf({ row, bond }: { row: Node<'float'>; bond: number }) {
  return row.add(1000).mod(2).oneMinus().mul(bond)
}
