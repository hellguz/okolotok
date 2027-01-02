import parts from 'place-parts'
import { MathUtils, type Node } from 'three/webgpu'
import { dot, float, fract, fwidth, min, mix, mx_noise_float, positionWorld, smoothstep, vec2, vec3 } from 'three/tsl'
import { createLitter } from './create-litter'
import type { GroundArrays } from './load-ground-arrays'
import { sampleGroundLayer } from './sample-ground-layer'

const { line, turn } = parts.boulevard ?? { line: [[0, 0], [0, 0], [0, 0]], turn: 0 }
const [west, bend, east] = line.map(([x, z]) => vec2(x, z))
/** Whether this place has such a path */
export const hasBoulevard = parts.boulevard !== undefined
/** Metres from the middle of the path to the outside of its stone edging, and the width of that edging */
const pathHalf = 1.7
const edgingWidth = 0.1
const pathTurn = turn * MathUtils.DEG2RAD
const stripePitch = 0.9
const stripeColour = vec3(0.165, 0.158, 0.14)
const darkStripeColour = vec3(0.034, 0.033, 0.032)
const edgingColour = vec3(0.2, 0.192, 0.17)
const damp = vec3(0.052, 0.036, 0.022)
const dry = vec3(0.135, 0.097, 0.058)
/** Share of the grid cells of createLitter with a leaf, in every season as in the photo */
const litterDensity = 0.58

/** The striped path with its straight stone edging, worked out from its line because the surface mask is too coarse for a sharp edge, and the leaves on the soil beside it */
export function createBoulevard({ arrays, p }: { arrays: GroundArrays; p: Node<'vec2'> }) {
  const away = measureAway(p)
  const blur = fwidth(away).add(0.004)
  const inside = smoothstep(blur, blur.negate(), away.sub(pathHalf))
  const isEdging = smoothstep(blur.negate(), blur, away.sub(pathHalf - edgingWidth))
  const pavers = sampleGroundLayer({ arrays, name: 'pavers', turn: pathTurn })
  const stripes = mix(stripeColour, darkStripeColour, createStripes()).mul(pavers.detail.mul(0.7).add(0.3))
  // soil right beside the edging hides the soft edge of the mask
  const beside = smoothstep(pathHalf + 0.9, pathHalf + 0.5, away)
  const near = nearBoulevard(p)
  // people walk beside the path, where the soil is trodden dark
  const trodden = mx_noise_float(p.mul(0.8)).add(mx_noise_float(p.mul(3)).mul(0.5)).mul(0.6).add(smoothstep(3.2, 2, away).mul(0.4)).add(0.35).clamp()
  return {
    inside,
    beside,
    colour: mix(stripes, edgingColour, isEdging),
    relief: mix(pavers.relief, vec3(0, 1, 0), isEdging),
    litter: createLitter({ p, density: float(litterDensity).mul(near) }),
    earth: mix(dry, damp, trodden),
    near,
  }
}

/** 1 along the path, fading to 0 where nothing of createBoulevard shows any more */
export function nearBoulevard(p: Node<'vec2'>) {
  return smoothstep(11, 7, measureAway(p))
}

/** Metres from the middle of the path */
function measureAway(p: Node<'vec2'>) {
  return min(distanceTo({ p, from: west, to: bend }), distanceTo({ p, from: bend, to: east }))
}

function distanceTo({ p, from, to }: { p: Node<'vec2'>; from: Node<'vec2'>; to: Node<'vec2'> }) {
  const line = to.sub(from)
  const offset = p.sub(from)
  return offset.sub(line.mul(dot(offset, line).div(dot(line, line)).clamp())).length()
}

/** 1 on the dark cross stripes */
function createStripes() {
  const along = positionWorld.x.mul(Math.cos(pathTurn)).add(positionWorld.z.mul(Math.sin(pathTurn)))
  const blur = fwidth(along).div(stripePitch).add(0.01)
  return smoothstep(blur.negate(), blur, fract(along.div(stripePitch)).sub(0.5).abs().sub(0.25))
}
