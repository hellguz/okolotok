import type { Node } from 'three/webgpu'
import { float, hash, select } from 'three/tsl'
import { leafKinds } from './leaf-kinds'

/** Kind of a leaf by the shares of the trees around (0 heart, 1 maple, 2 small), and its half length in metres */
export function pickLeafKind({ seed, maple, small }: { seed: Node<'uint'>; maple: Node<'float'>; small: Node<'float'> }) {
  const chance = hash(seed.add(17))
  const kind = select(chance.lessThan(maple), float(1), select(chance.lessThan(maple.add(small)), float(2), float(0))).toVar()
  const [heart, lobed, little] = [leafKinds.heart.radius, leafKinds.maple.radius, leafKinds.small.radius].map(([least, most]) => hash(seed.add(19)).mul(most - least).add(least))
  return { kind, size: select(kind.lessThan(0.5), heart, select(kind.lessThan(1.5), lobed, little)) }
}
