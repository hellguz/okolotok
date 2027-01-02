import type { Node } from 'three/webgpu'
import { max, smoothstep } from 'three/tsl'

/** Mean of findLeafCrust() over many leaves, for where single ones are too small to see */
export const meanCrust = 0.25

/** How white full frost makes a spot of a fallen leaf: crystals sit on raised rims and veins, in crumbs, and dust only some of the leaves. Raised is 1 on rims and veins, luck a number of the whole leaf and grain a fine noise, all 0-1 */
export function findLeafCrust({ raised, luck, grain }: { raised: Node<'float'>; luck: Node<'float'>; grain: Node<'float'> }) {
  const bears = smoothstep(0.05, 0.75, luck)
  const edge = raised.mul(smoothstep(0.35, 0.65, grain.add(bears.mul(0.2)))).mul(bears.mul(0.7).add(0.15))
  const dust = smoothstep(0.45, 1, luck).mul(smoothstep(0.2, 0.7, grain)).mul(0.65)
  return max(edge, dust)
}
