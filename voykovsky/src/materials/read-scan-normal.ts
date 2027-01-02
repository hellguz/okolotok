import type { Node } from 'three/webgpu'
import { select, vec3 } from 'three/tsl'

/** Blue of a scanned normal is above a half, as it looks out of the surface; a picture without blue reads as none */
const leastBlue = 0.25

/** The normal that a scan holds at a place, as numbers of 0 to 1. At the start the picture holds all three numbers; once the place has opened it is swapped for one of two numbers, x and y of the unit normal (pack-scan.ts), from which z follows. One shader reads both, so nothing is compiled anew at the swap */
export function readScanNormal(read: Node<'vec4'>): Node<'vec3'> {
  const flat = read.rg.mul(2).sub(1)
  return vec3(read.rg, select(read.b.greaterThan(leastBlue), read.b, flat.dot(flat).oneMinus().max(0).sqrt().mul(0.5).add(0.5)))
}
