import { dFdx, dFdy, floor, fract, float, hash, int, max, mat2, mix, mx_noise_float, smoothstep, texture, vec2, vec3 } from 'three/tsl'
import { driftWidth, findLitterDensity } from '../litter/find-litter-density'
import { readFluff } from '../litter/read-fluff'
import { readLitter } from '../litter/read-litter'
import type { GroundCover } from './cover-ground'
import { whereSeen } from './where-seen'

/** Metres of the two pictures that make the wool, and between single tufts */
const width = { coarse: 1.13, fine: 0.41, tufts: 0.12 }
/** Turned against each other, so that neither shows its repeat */
const turned = mat2(0.8, 0.6, -0.6, 0.8)

/** Poplar fluff on the ground: soft white drifts along kerbs and walls, a thin veil in grass and single tufts; rain makes grey felt of it. Call only where fluff is above 0 */
export function addFluff({ at, ground, shares, byKerb, byLawn, busy, environment }: GroundCover) {
  const { fluff, wetness } = environment.uniforms
  const { colour, relief, rough, gloss } = ground
  const { tile } = environment.cover
  const map = readLitter({ environment, place: at })
  const drift = texture(tile, at.div(driftWidth)).depth(int(0)).r
  const thinned = shares.lawn.mul(-0.6).add(1)
  const density = findLitterDensity({ under: readFluff({ environment, place: at }), distance: map.distance, drift, asphalt: shares.asphalt, paving: shares.paving, byKerb, byLawn, busy, litter: fluff, decay: float(0) }).mul(thinned).mul(0.85).mul(byKerb.mul(shares.asphalt).mul(0.7).add(1)).clamp().toVar()
  const pixel = max(dFdx(at).length(), dFdy(at).length()).toVar()
  whereSeen(density.sub(0.004).max(0), () => {
    // wind tears the drifts; on bare earth nothing holds them, so little stays and the earth shows through
    const torn = smoothstep(-0.3, 0.5, mx_noise_float(at.mul(0.9).add(31)).add(mx_noise_float(at.mul(2.7).add(7)).mul(0.6))).toVar()
    density.mulAssign(mix(torn.mul(0.6).add(0.6), torn.mul(0.62).add(0.05), shares.soil))
    const coarse = texture(tile, at.div(width.coarse)).depth(int(0)).toVar()
    const fine = texture(tile, turned.mul(at).div(width.fine)).depth(int(0)).toVar()
    const wool = coarse.r.mul(0.55).add(fine.r.mul(0.25)).add(fine.a.mul(0.2)).toVar()
    const drifts = smoothstep(density.mul(-1.05).add(0.86), density.mul(-1.05).add(1.2), wool.add(density.mul(0.12)))
    const cell = floor(at.div(width.tufts)).toVar()
    // hash turns every number below 0 into the same value, so the cells are counted from 0
    const id = cell.mod(2000).dot(vec2(1, 2003)).toVar()
    const middle = vec2(hash(id), hash(id.add(3))).mul(0.6).add(0.2)
    const size = hash(id.add(5)).mul(0.07).add(0.045)
    const tuft = smoothstep(size, size.mul(0.1), fract(at.div(width.tufts)).sub(middle).length().add(fine.a.sub(0.5).mul(0.09))).mul(smoothstep(hash(id.add(7)), hash(id.add(7)).sub(0.05), density.mul(1.4)))
    const tufts = mix(tuft, density.mul(0.03), smoothstep(0.004, 0.014, pixel))
    const share = max(drifts.mul(mix(float(0.8), float(0.5), shares.soil)), tufts.mul(0.6)).mul(wetness.mul(-0.3).add(1)).toVar()
    // what soaks the ground afterwards darkens the felt too
    const tone = mix(vec3(0.76, 0.75, 0.71), vec3(0.4, 0.385, 0.35), wetness).mul(wool.mul(0.45).add(0.66))
    const slope = coarse.gb.sub(0.5).mul(0.8).add(fine.gb.sub(0.5).mul(0.5)).mul(wetness.mul(-0.75).add(1))
    colour.assign(mix(colour, tone, share))
    rough.assign(mix(rough, float(0.96), share))
    gloss.assign(mix(gloss, float(0.3), share))
    relief.assign(mix(relief, vec3(slope.x, 1, slope.y), share))
  })
}
