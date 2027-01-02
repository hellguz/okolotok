import type { Node } from 'three/webgpu'
import { dFdx, dFdy, exp, float, fract, If, int, max, min, mix, mx_noise_float, smoothstep, texture, vec2, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { driftWidth, findLitterDensity } from '../litter/find-litter-density'
import { findLeafCrust, meanCrust } from '../litter/find-leaf-crust'
import { findCrushing } from '../litter/find-road-litter'
import { leafKinds, type LeafKind } from '../litter/leaf-kinds'
import { leafTone } from '../litter/leaf-tone'
import { readLitter } from '../litter/read-litter'
import type { GroundCover } from './cover-ground'
import { leafCover, leafCrust } from './leaf-cover'
import { soaked } from './soaked'
import { whereSeen } from './where-seen'

/** Each picture is laid twice, turned by these angles in radians and moved, and the two take turns, which hides that it repeats */
const takes = [{ turn: 0.35, move: 3.7 }, { turn: 1.93, move: 11.3 }]
/** Metres per pixel between which single leaves melt into their share of the ground */
const melting = [0.035, 0.28]
/** Tones that stand for the leaves of the tile where single ones are too small to see, a quarter of them each; the colour of their middle tone would be a brown that few leaves have. dim is what the shaded rims take, both measured on the tile */
const mixed = { tones: [0.22, 0.43, 0.615, 0.81], dim: 0.955 }
/** Metres across the picture that keeps a distant carpet speckled */
const speckled = 7.3
/** Leaves on top of each other in a closed carpet, see fill-leaf-tile.ts */
const thickness = 2.6
const kinds: LeafKind[] = ['heart', 'maple', 'small']

/** Lays a carpet of fallen leaves of the trees that stand here, with rotten ones breaking up into mud */
export function addLeaves({ at, ground, shares, byKerb, byLawn, busy, wear, besideTram, environment }: GroundCover) {
  const { litter, litterDecay, wetness, frost, snowCover } = environment.uniforms
  const { colour, relief, rough, gloss } = ground
  const map = readLitter({ environment, place: at })
  const drift = texture(environment.cover.tile, at.div(driftWidth)).depth(int(0)).r
  const hard = max(shares.asphalt, shares.paving).toVar()
  const density = findLitterDensity({ ...map, drift, asphalt: shares.asphalt, paving: shares.paving, byKerb, byLawn, busy, litter, decay: litterDecay, traffic: { wear, snow: snowCover } }).mul(besideTram).toVar()
  const [right, down] = [dFdx(at).toVar(), dFdy(at).toVar()]
  whereSeen(density.sub(0.003).max(0), () => {
    const far = smoothstep(melting[0], melting[1], max(right.length(), down.length())).toVar()
    // metres wide patches, in which wind left more leaves or fewer
    const [broad, narrow] = [mx_noise_float(at.mul(0.47).add(71)).toVar(), mx_noise_float(at.mul(1.3).add(17)).toVar()]
    density.mulAssign(broad.mul(0.8).add(narrow.mul(0.45)).add(1).max(0.1))
    density.assign(density.min(1))
    const turns = smoothstep(-0.25, 0.25, broad).toVar()
    // light hardly reaches what lies between and under them
    colour.mulAssign(density.mul(-0.5).add(1))
    const crushed = findCrushing({ asphalt: shares.asphalt, busy, byKerb, wear }).toVar()
    // some spots turned earlier than others, which keeps a distant carpet from being one flat colour
    const turned = drift.sub(0.5).mul(0.4).add(narrow.mul(0.16)).sub(broad.mul(0.14)).add(crushed.mul(0.2)).toVar()
    const speck = texture(environment.cover.tile, at.div(speckled)).depth(int(0)).grad(right.div(speckled), down.div(speckled)).a.sub(0.5).mul(far).toVar()
    const blurred = mixTones({ environment, turned: turned.add(speck.mul(0.7)), maple: map.maple }).toVar()
    // mush: what feet, wheels and rain made of the leaves lies between those that are still whole
    const mud = exp(density.mul(-thickness)).oneMinus().mul(smoothstep(0.35, 1, litterDecay)).mul(mix(float(0.8), float(0.45), hard)).toVar()
    // and wheels smear some of them over the road at once
    mud.assign(max(mud, exp(density.mul(-thickness)).oneMinus().mul(crushed).mul(0.35)))
    // the ground under it is darkened by water later, and rotten leaves already are
    const dry = mix(float(1), mix(float(soaked.lawn), float(soaked.asphalt), hard), wetness).toVar()
    colour.assign(mix(colour, mix(vec3(0.075, 0.053, 0.035), vec3(0.036, 0.025, 0.017), wetness).div(dry), mud))
    const crumbs = texture(environment.cover.tile, at.div(0.83)).depth(int(0)).grad(right.div(0.83), down.div(0.83)).a
    const broken = smoothstep(0.42, 0.5, crumbs.add(litterDecay.mul(0.42)).sub(0.42)).mul(smoothstep(0.2, 0.5, litterDecay)).toVar()
    broken.assign(max(broken, smoothstep(0.42, 0.5, crumbs.sub(0.04)).mul(crushed)))
    const present = { heart: map.maple.add(map.small).oneMinus().max(0).toVar(), maple: map.maple, small: map.small }
    for (const kind of kinds) for (const [i, take] of takes.entries()) {
      const part = density.mul(present[kind]).mul(min(i ? turns.mul(2) : turns.oneMinus().mul(2), 1)).toVar()
      whereSeen(part.sub(0.002).max(0), () => {
        const { layer, width, closes } = leafKinds[kind]
        const [c, s] = [Math.cos(take.turn), Math.sin(take.turn)]
        const place = turn({ p: at, c, s }).add(take.move).div(width)
        const leaf = texture(environment.cover.tile, place).depth(int(layer)).grad(turn({ p: right, c, s }).div(width), turn({ p: down, c, s }).div(width)).toVar()
        const whole = smoothstep(part, part.sub(0.015), leaf.a).mul(leaf.a.lessThan(0.99).select(1, 0))
        const share = mix(whole, exp(part.mul(speck.mul(2).add(1)).mul(-closes)).oneMinus(), far).mul(broken.mul(0.8).oneMinus()).mul(0.98).toVar()
        const slope = turn({ p: leaf.gb.sub(0.5), c, s: -s }).toVar()
        const maple = float(kind === 'maple' ? 1 : 0)
        const rim = smoothstep(0.08, 0.3, slope.length()).toVar()
        const single = leafTone({ environment, tone: leaf.r.add(turned).max(0), maple }).mul(rim.mul(0.3).oneMinus())
        const tone = mix(single, blurred, far)
        const lift = slope.mul(mix(float(2.2), float(0.5), max(wetness, litterDecay.mul(0.6))))
        colour.assign(mix(colour, tone.div(dry), share))
        rough.assign(mix(rough, mix(float(0.8), float(0.62), wetness), share))
        gloss.assign(mix(gloss, mix(float(0.55), float(1), wetness), share))
        relief.assign(mix(relief, vec3(lift.x, 1, lift.y), share))
        If(frost.greaterThan(0), () => {
          // the share from which on a leaf lies there is the same all over it; it swings to and fro, so that blurred borders bring no odd values
          const luck = fract(leaf.a.mul(5)).mul(2).sub(1).abs()
          const crust = findLeafCrust({ raised: smoothstep(0.12, 0.27, slope.length()), luck, grain: crumbs })
          leafCrust.assign(mix(leafCrust, mix(crust, float(meanCrust), far), share))
          leafCover.assign(mix(leafCover, 1, share))
        })
      })
    }
  })
}

/** Mean colour of many leaves */
function mixTones({ environment, turned, maple }: { environment: Environment; turned: Node<'float'>; maple: Node<'float'> }) {
  const sum = mixed.tones.map((tone) => leafTone({ environment, tone: turned.add(tone).max(0), maple })).reduce((all, one) => all.add(one))
  return sum.mul(mixed.dim / mixed.tones.length)
}

function turn({ p, c, s }: { p: Node<'vec2'>; c: number; s: number }) {
  return vec2(p.x.mul(c).sub(p.y.mul(s)), p.x.mul(s).add(p.y.mul(c)))
}
