import type { Node } from 'three/webgpu'
import { dFdx, dFdy, exp, float, floor, fract, int, max, mix, mx_noise_float, select, smoothstep, step, texture, time, vec2, vec3 } from 'three/tsl'
import { leafKinds } from '../litter/leaf-kinds'
import { leafTone } from '../litter/leaf-tone'
import { readLitter } from '../litter/read-litter'
import { readWater } from '../litter/read-water'
import type { GroundCover } from './cover-ground'
import { standingWater } from './standing-water'
import { whereSeen } from './where-seen'

/** Seconds that a picture of leaves drifts before it fades into one that starts anew */
const drifting = 9
/** Leaves on top of each other where they cover all of the water */
const thickness = 2.6

/** Leaves that float on standing water, drift with it and gather at its edge; those that sank lie below as addLeaves() left them. Call after the water, only where litter is above 0 */
export function addFloatingLeaves({ at, ground, environment }: GroundCover) {
  const { litterDecay, ice } = environment.uniforms
  const { colour, relief, rough, gloss } = ground
  const [right, down] = [dFdx(at).toVar(), dFdy(at).toVar()]
  whereSeen(standingWater.sub(0.15).max(0), () => {
    const map = readLitter({ environment, place: at })
    const { flow } = readWater({ environment, place: at })
    // they stick together in rafts, and most lie where the water ends
    const rafts = smoothstep(0.05, 0.5, mx_noise_float(at.mul(0.9)))
    const edge = smoothstep(1, 0.6, standingWater).mul(smoothstep(0.15, 0.4, standingWater))
    const part = map.under.mul(0.8).add(0.12).mul(environment.uniforms.litter).mul(rafts.mul(0.3).add(edge.mul(0.45)).add(0.07)).mul(litterDecay.mul(-0.6).add(1)).toVar()
    const isMaple = map.maple.greaterThan(map.small).and(map.maple.greaterThan(0.4))
    const isSmall = map.small.greaterThan(map.maple).and(map.small.greaterThan(0.4))
    const width = select(isMaple, float(leafKinds.maple.width), select(isSmall, float(leafKinds.small.width), float(leafKinds.heart.width))).toVar()
    const layer = select(isMaple, int(leafKinds.maple.layer), select(isSmall, int(leafKinds.small.layer), int(leafKinds.heart.layer))).toVar()
    const [slopeX, slopeY] = [right.div(width), down.div(width)]
    const far = smoothstep(0.012, 0.045, max(right.length(), down.length()))
    // ice holds them where they are
    const drift = time.mul(step(ice, 0.3)).toVar()
    for (const start of [0, 0.5]) {
      const beat = drift.div(drifting).add(start).toVar()
      const age = fract(beat).toVar()
      const shown = part.mul(smoothstep(0, 0.3, age)).mul(smoothstep(1, 0.7, age)).toVar()
      const place = at.sub(flow.mul(age.sub(0.5)).mul(drifting)).div(width).add(vec2(0.37, 0.61).mul(floor(beat).mod(64))).add(start)
      const leaf = texture(environment.cover.tile, place).depth(layer).grad(slopeX, slopeY).toVar()
      const share = mix(smoothstep(shown, shown.sub(0.015), leaf.a), exp(shown.mul(-thickness)).oneMinus(), far).mul(smoothstep(0, 0.01, shown)).toVar()
      const slope: Node<'vec2'> = leaf.gb.sub(0.5)
      const tone = leafTone({ environment, tone: leaf.r, maple: select(isMaple, float(1), float(0)) })
      colour.assign(mix(colour, tone, share))
      rough.assign(mix(rough, float(0.45), share))
      gloss.assign(mix(gloss, float(0.9), share))
      relief.assign(mix(relief, vec3(slope.x, 1, slope.y), share))
      standingWater.mulAssign(share.oneMinus())
    }
  })
}
