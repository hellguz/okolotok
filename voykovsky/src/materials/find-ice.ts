import type { Node } from 'three/webgpu'
import { cameraPosition, exp, float, floor, fract, hash, If, int, max, mix, mx_worley_noise_vec2, positionWorld, smoothstep, texture, vec4 } from 'three/tsl'
import type { Environment } from '../environment/environment'

/** Metres of water that are frozen when ice is nearly 1, by which that edge frays, and how soft it is */
const front = { deepest: 0.085, frays: 0.012, soft: 0.005 }
/** Metres of water that had drained from under thin ice, and between the lines that it left while it sank */
const hollow = { deepest: 0.028, step: 0.0045 }
/** Metres between cracks and between bubbles, and metres from the eye up to which they show */
const crack = { apart: 0.95, wide: 0.016, farthest: 22 }
const bubble = { apart: 0.037, farthest: 9 }

/** Ice on standing water of some metres of depth: share that is frozen, how white trapped air makes it, and its slope along x and z. Puddles freeze from their rim inwards */
export function findIce({ environment, at, depth }: { environment: Environment; at: Node<'vec2'>; depth: Node<'float'> }): Node<'vec4'> {
  const { ice } = environment.uniforms
  const { tile } = environment.cover
  const distance = positionWorld.sub(cameraPosition).length().toVar()
  const cloud = texture(tile, at.div(3.7)).depth(int(0)).toVar()
  const fine = texture(tile, at.yx.div(0.83)).depth(int(0)).toVar()
  // in lasting frost even deep water closes
  const reached = ice.mul(front.deepest).add(cloud.r.sub(0.5).mul(front.frays)).add(smoothstep(0.85, 1, ice)).toVar()
  const frozen = smoothstep(reached, reached.sub(front.soft), depth).mul(smoothstep(0, 0.08, ice)).toVar()
  // the ground drank the water below, so air lies under the thin ice, in bands that follow the shore
  const level = depth.add(cloud.a.sub(0.5).mul(0.018)).toVar()
  const thin = smoothstep(hollow.deepest, 0.004, level).toVar()
  const band = fract(depth.add(fine.r.mul(0.0015)).add(cloud.r.mul(0.004)).div(hollow.step))
  const line = smoothstep(0.62, 0.86, band).mul(smoothstep(1, 0.92, band)).mul(smoothstep(30, 8, distance)).mul(smoothstep(0.036, 0.012, level))
  const white = max(thin.mul(cloud.r.mul(0.5).add(fine.a.mul(0.25)).add(0.32)), line.mul(0.5)).toVar()
  If(distance.lessThan(crack.farthest), () => {
    const near = smoothstep(crack.farthest, crack.farthest * 0.4, distance)
    const cells = mx_worley_noise_vec2(at.add(fine.gb.sub(0.5).mul(0.05)).add(cloud.gb.sub(0.5).mul(0.6)).div(crack.apart)).toVar()
    const gap = cells.y.sub(cells.x)
    // a sharp white line with a faint pale wing beside it
    const split = smoothstep(crack.wide, 0, gap).mul(0.55).add(exp(gap.mul(-22)).mul(0.1)).mul(smoothstep(0.45, 0.65, cloud.a))
    white.assign(max(white, split.mul(near)))
  })
  If(distance.lessThan(bubble.farthest), () => {
    const near = smoothstep(bubble.farthest, bubble.farthest * 0.4, distance)
    white.assign(max(white, findBubbles(at).mul(near).mul(smoothstep(0.52, 0.75, cloud.r)).mul(0.5)))
  })
  const slope = fine.gb.sub(0.5).mul(mix(float(0.05), float(0.22), white)).add(cloud.gb.sub(0.5).mul(0.05))
  return vec4(frozen, white.clamp(), slope)
}

/** Round bubbles of all sizes, each at its own place in its cell */
function findBubbles(at: Node<'vec2'>) {
  const place = at.div(bubble.apart).toVar()
  const cell = floor(place).toVar()
  // hash turns all numbers below 0 into the same value
  const id = cell.x.mod(997).add(cell.y.mod(991).mul(997)).toVar()
  const size = hash(id).pow(4).mul(0.3).sub(0.01).max(0.001)
  const middle = vec4(hash(id.add(1000003)), hash(id.add(2000003)), 0, 0).xy.mul(0.4).add(0.3)
  const away = fract(place).sub(middle).length()
  return smoothstep(size, size.mul(0.7), away)
}
