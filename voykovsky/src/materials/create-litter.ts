import type { Node } from 'three/webgpu'
import { abs, dot, float, floor, fract, fwidth, hash, mix, select, smoothstep, step, vec2, vec3 } from 'three/tsl'

const leafColour = vec3(0.3, 0.19, 0.055)
const dryLeafColour = vec3(0.17, 0.095, 0.04)
/** What the winter leaves of them */
const oldLeafColour = vec3(0.13, 0.088, 0.052)
/** Metres between fallen leaves */
const pitch = 0.11
/** Share of the ground that leaves in every cell cover */
const fullCover = 0.155

/** One small leaf in some cells of a grid, as many as density says; far away they fade to their share of the ground. Age 1 has last year's leaves */
export function createLitter({ p, density, age = float(0) }: { p: Node<'vec2'>; density: Node<'float'>; age?: Node<'float'> }) {
  const cell = p.div(pitch)
  // hash turns every number below 0 into the same value, so the cells are counted from 0
  const id = dot(floor(cell).mod(4000), vec2(1, 4001))
  const centre = vec2(hash(id), hash(id.add(31))).mul(0.4).add(0.3)
  const offset = fract(cell).sub(centre)
  const slant = hash(id.add(57)).sub(0.5)
  const leaf = step(abs(offset.x.add(offset.y.mul(slant))).mul(1.5).add(abs(offset.y)), 0.27).mul(step(density.oneMinus(), hash(id.add(83))))
  const fade = smoothstep(0.25, 0.9, fwidth(cell).length())
  return {
    colour: mix(select(hash(id.add(101)).greaterThan(0.6), leafColour, dryLeafColour), oldLeafColour, age),
    share: mix(leaf, density.mul(fullCover), fade),
  }
}
