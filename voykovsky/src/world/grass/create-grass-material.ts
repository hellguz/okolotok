import { DoubleSide, MeshStandardNodeMaterial, type Node } from 'three/webgpu'
import { attribute, cameraViewMatrix, clamp, cos, dot, float, floor, Fn, fract, hash, If, max, mix, mx_noise_float, normalize, positionPrevious, select, sin, smoothstep, step, time, varying, vec2, vec3 } from 'three/tsl'
import { config } from '../../config'
import type { Environment } from '../../environment/environment'
import { dullSheen } from '../../materials/dull-sheen'
import { findRime, rimeColour } from '../../materials/find-rime'
import type { GrassLevel } from './grass-level'
import { herbKinds } from './create-herbs'

/** What stands in the four corners for paving and soil at the last roots; the edge itself is .5 and kerb stones reach to .37 */
const lastRoot = 0.36
/** Share of the distance that a blade is wide at least, about a pixel of a screen with 1080 rows */
const pixel = 0.0009
const dryColour = vec3(0.21, 0.172, 0.088)
const dandelionColour = vec3(0.72, 0.47, 0.02)
/** How much longer the stems of dandelions are in spring, per metre of height of the lawn */
const dandelionRise = 6
/** A blade that is the head of a dandelion: its width and height, how high it floats at least, and the metres in which such heads take over from the herbs */
const farHead = { width: 0.042, height: 0.03, low: 0.035, from: 4, to: 10 }
const mudColour = vec3(0.034, 0.027, 0.018)
const fluffColour = vec3(0.62, 0.61, 0.57)
const snowColour = vec3(0.8, 0.83, 0.87)

interface Turn { cos: Node<'float'>; sin: Node<'float'>; mirror: Node<'float'> }

interface GrassInput {
  level: GrassLevel
  /** Middle of the square and its ground in xyz, height of the lawn in w */
  place: Node<'vec4'>
  /** Paving and bare soil in the four corners, see find-lawn.ts */
  hard: Node<'vec4'>
  /** Colour of the ground, and the share of blades that stand */
  tone: Node<'vec4'>
  /** Slope along x and z, and the metres of snow and water around the blades; whole numbers of w are fiftieths of the wind in metres per second, the rest is poplar fluff */
  state: Node<'vec4'>
  viewer: Node<'vec3'>
  /** How many dandelions and how much clover flower, and how far it is their first bloom in spring */
  bloom: Node<'vec3'>
  environment: Environment
}

/** Blades of one layer. Nearly all is worked out per vertex, because blades are small and many */
export function createGrassMaterial({ level: { cell, reach, width, isHerbs, heads = 0 }, place, hard, tone, state, viewer, bloom, environment }: GrassInput) {
  const material = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.72 })
  const { sunDirection, daylight, straw, mud, frost, wetness, snowCover, snowAge, windDirection, leaves } = environment.uniforms
  const [root, blade, shape] = [attribute<'vec3'>('root', 'vec3'), attribute<'vec4'>('blade', 'vec4'), attribute<'vec3'>('position', 'vec3')]
  const [rank, shade] = [root.z, blade.z]
  const square = floor(place.xz.div(cell)).add(20000).toVar()
  const chance = hash(square.x.toUint().mul(40009).add(square.y.toUint())).toVar()
  // eight turns of the same patch still close to a whole lawn
  const quarter = floor(chance.mul(4)).mul(Math.PI / 2)
  const turned: Turn = { cos: cos(quarter).toVar(), sin: sin(quarter).toVar(), mirror: select(chance.mul(4).fract().greaterThan(0.5), float(1), float(-1)) }
  const local = turnBy({ at: root.xy, turned })
  const spot = place.xz.add(local.mul(cell)).toVar()
  const away = spot.sub(viewer.xz).toVar()
  const distance = away.length().toVar()
  const luck = shade.mul(7.31).add(chance.mul(3.7)).fract().toVar()

  // how much of the blade stands here: paving, thin places and the end of the layer take it away, the highest ranks first
  const at = local.add(0.5)
  const paved = blendCorners({ corners: floor(hard).div(200), at }).toVar()
  // grass thins out raggedly into bare soil and leaves a few single blades there
  const soil = blendCorners({ corners: fract(hard), at })
  const open = isHerbs ? step(soil, 0.12) : mix(float(1), float(0.1), smoothstep(0.02, 0.8, soil.add(luck.sub(0.5).mul(0.6)))).toVar()
  const isRooted = step(paved, luck.mul(0.05).add(lastRoot - 0.05))
  const near = smoothstep(reach * 0.45, reach, distance).oneMinus()
  // dandelions are out before the other herbs
  const season = isHerbs ? max(leaves.mul(straw.oneMinus()), bloom.z.mul(step(herbKinds.dandelion - 0.5, blade.w))) : float(1)
  const stands = isRooted.mul(smoothstep(rank, rank.add(0.08), tone.w.mul(open).mul(near).mul(season).mul(isHerbs ? 0.75 : 1.08))).toVar()

  const up = isHerbs ? clamp(shape.y.mul(9), 0.35, 1) : blade.w
  // tall where no mower reaches, right beside a kerb
  const fringe = smoothstep(0.02, 0.3, paved).mul(0.3).add(1)
  // dead and wet blades lie down
  const flat = clamp(straw.mul(0.4).add(straw.mul(mud).mul(0.45)).add(mud.mul(0.05)), 0, 0.8).toVar()
  const clump = isHerbs ? findClump({ kind: blade.w, place, bloom }).toVar() : vec2(1, 0)
  const isHead = heads > 0 ? findHeads({ share: heads, bloom, at: place.xz, distance, luck }).toVar() : undefined
  const height = isHerbs ? stands.mul(findBloom({ kind: blade.w, bloom })).mul(clump.x).mul(shade.mul(0.4).add(0.8)) : place.w.mul(shade.mul(shade).mul(0.85).add(0.6)).mul(fringe).mul(stands)
  const spread = turnBy({ at: shape.xz, turned }).mul(height).mul(isHerbs ? float(1) : flat.mul(1.3).add(1))
  const heading = vec2(cos(windDirection), sin(windDirection)).toVar()
  // the same gusts that blow the leaves, and every blade trembles by itself
  const tremble = sin(time.mul(5.3).add(luck.mul(40))).mul(0.2)
  const push = clamp(floor(state.w).mul(0.047 / 50).mul(tremble.add(1)), 0, 0.6).toVar()
  const bent = spread.add(heading.mul(push).mul(up.mul(up)).mul(height).mul(isHerbs ? 0.3 : 1))
  const grown = shape.y.mul(height).mul(isHerbs ? clump.y.add(1) : flat.mul(0.6).add(push.mul(push).mul(up)).oneMinus())
  const lift = isHead ? mix(grown, place.w.mul(shade.mul(0.5).add(0.75)).add(farHead.low).add(up.mul(farHead.height)).mul(stands), isHead) : grown
  // seen from afar blades turn their flat side to the eye, or they would be thinner than a pixel
  const facing = vec2(away.y.negate(), away.x).div(max(distance, 0.01))
  const side = blade.x.mul(blade.x).add(blade.y.mul(blade.y)).sqrt()
  const own = turnBy({ at: blade.xy, turned })
  const across = mix(own, facing.mul(side).mul(select(dot(own, facing).lessThan(0), float(-1), float(1))), smoothstep(3, 11, distance))
  const least = shade.mul(0.5).add(0.75).mul(width)
  const wide = across.mul(max(isHead ? mix(least, farHead.width, isHead) : least, distance.mul(pixel))).mul(0.5).mul(smoothstep(0, 0.4, stands))
  const flatSpot = spot.add(isHead ? bent.mul(isHead.oneMinus()) : bent).add(isHerbs ? vec2(0) : wide)
  const ground = place.y.add(dot(state.xy, flatSpot.sub(place.xz)))
  material.positionNode = settle(vec3(flatSpot.x, ground.add(lift).sub(state.z), flatSpot.y))

  // light falls through the blades when the sun stands behind them
  const through = max(dot(normalize(vec3(away.x, viewer.y.negate().add(place.y), away.y)), sunDirection), 0).pow(3).mul(up).mul(daylight)
  const reached = smoothstep(reach * 0.5, reach, distance)
  // dark between the blades close by; far away the ground has the same mean, so the layers end unseen
  const depth = mix(up.mul(1.25).add(0.68), up.mul(0.4).add(0.85), max(smoothstep(4, 24, distance), reached.mul(0.4)))
  const varied = vec3(luck.sub(0.5).mul(0.42).add(1), luck.sub(0.5).mul(0.12).add(1), luck.sub(0.5).mul(-0.3).add(1)).mul(shade.mul(0.4).add(0.8))
  const isDry = step(straw.mul(0.4).oneMinus().mul(0.93), luck).mul(shade.mul(0.5).add(0.4))
  const lawn = isHerbs ? findHerbColour(blade.w).mul(varied) : mix(tone.xyz.mul(varied), dryColour, isDry)
  // single blades on bare soil catch more light than those in a closed lawn
  const lone = tone.w.mul(open).oneMinus().mul(0.45).add(1)
  const lit = lawn.mul(depth).mul(lone).mul(mix(vec3(1.14, 1.08, 0.9), vec3(1), smoothstep(10, 30, distance))).mul(mix(vec3(1), vec3(1.9, 2.1, 1.1), through))
  const soaked = wetness.mul(0.16).oneMinus()
  // the tone of the lawn holds the mud of trodden places already; rain only splashes a little onto the feet of the others
  const dirty = mud.mul(up.mul(1.6).oneMinus().max(0)).mul(0.35)
  const muddied = mix(lit.mul(soaked), mudColour, dirty)
  const rime = Fn(() => {
    const result = float(0).toVar()
    if (config.weather.hasSnow) If(frost.greaterThan(0), () => { result.assign(findRime({ environment, place: vec3(spot.x, place.y, spot.y), stray: luck })) })
    return result
  })()
  // crystals at the tips light up against the sun
  const rimed = mix(muddied, rimeColour.mul(through.mul(0.5).add(1)), rime.mul(up.mul(0.75).add(0.2)).mul(luck.mul(0.4).add(0.6)))
  const laden = snowCover.mul(snowAge.oneMinus()).mul(up).mul(step(0.45, luck)).mul(0.6)
  // much fluff hangs in some blades and none in most
  const fluffy = smoothstep(0, 0.35, fract(state.w).sub(luck.mul(0.6))).mul(0.8).mul(up.mul(0.7).add(0.3))
  const flowered = isHead ? mix(rimed, dandelionColour, isHead) : rimed
  material.colorNode = varying(mix(mix(flowered, fluffColour.mul(wetness.mul(-0.5).add(1)), fluffy), snowColour, laden))
  material.aoNode = varying(mix(up.mul(0.35).add(0.65), float(1), smoothstep(6, 28, distance)))
  // lit like the lawn below, each blade a little to its own side, which fades with the distance
  const lean = turnBy({ at: vec2(blade.y.negate(), blade.x), turned }).mul(side.greaterThan(0).select(float(1), float(0)))
  const aside = vec3(lean.x, 0, lean.y).mul(smoothstep(20, 2, distance).mul(0.4).add(0.12))
  material.normalNode = cameraViewMatrix.transformDirection(varying(normalize(vec3(state.x.negate(), 1, state.y.negate()).add(aside)))).normalize()
  dullSheen({ material, gloss: float(config.gloss.lawn) })
  return material
}

/** Turns a direction of the patch into one on the map */
function turnBy({ at, turned: { cos, sin, mirror } }: { at: Node<'vec2'>; turned: Turn }) {
  const x = at.x.mul(mirror)
  return vec2(x.mul(cos).sub(at.y.mul(sin)), x.mul(sin).add(at.y.mul(cos)))
}

/** Value between the four corners of the square */
function blendCorners({ corners, at }: { corners: Node<'vec4'>; at: Node<'vec2'> }) {
  return mix(mix(corners.x, corners.y, at.x), mix(corners.z, corners.w, at.x), at.y)
}

function findHerbColour(kind: Node<'float'>) {
  const leaf = select(kind.lessThan(herbKinds.clover + 0.5), vec3(0.046, 0.098, 0.034), select(kind.lessThan(herbKinds.plantain + 0.5), vec3(0.06, 0.102, 0.034), vec3(0.052, 0.104, 0.026)))
  const flower = select(kind.lessThan(herbKinds.yellow + 0.5), dandelionColour, vec3(0.47, 0.44, 0.39))
  const isStem = step(0.2, kind.fract())
  return select(kind.lessThan(herbKinds.dandelion + 0.5), leaf, mix(flower, vec3(0.1, 0.13, 0.05), isStem))
}

/** Leaves stay all summer, flowers have their weeks */
function findBloom({ kind, bloom }: { kind: Node<'float'>; bloom: Node<'vec3'> }) {
  return select(kind.lessThan(herbKinds.dandelion + 0.5), float(1), select(kind.lessThan(herbKinds.yellow + 0.5), bloom.x, bloom.y))
}

/** In spring dandelions stand close together in some places and are missing in others, and reach out of the lawn: x is their size against other weeks, y what their stems gain. The place is only looked at in those weeks */
function findClump({ kind, place, bloom }: { kind: Node<'float'>; place: Node<'vec4'>; bloom: Node<'vec3'> }) {
  return Fn(() => {
    const clump = vec2(1, 0).toVar()
    If(bloom.z.greaterThan(0).and(kind.greaterThan(herbKinds.yellow - 0.5)).and(kind.lessThan(herbKinds.yellow + 0.5)), () => {
      clump.assign(mix(clump, vec2(smoothstep(0.1, 0.4, findDandelions(place.xz)).mul(1.2), place.w.mul(dandelionRise)), bloom.z))
    })
    return clump
  })()
}

/** 1 for the few blades that are the head of a dandelion in spring, far off where the herbs have ended, in the same clumps */
function findHeads({ share, bloom, at, distance, luck }: { share: number; bloom: Node<'vec3'>; at: Node<'vec2'>; distance: Node<'float'>; luck: Node<'float'> }) {
  return Fn(() => {
    const isHead = float(0).toVar()
    const draw = luck.mul(17.3).fract()
    If(bloom.z.greaterThan(0).and(draw.lessThan(share)), () => { isHead.assign(step(draw, findDandelions(at).mul(bloom.z).mul(smoothstep(farHead.from, farHead.to, distance)).mul(share))) })
    return isHead
  })()
}

/** How thick dandelions stand at a place, 0-1: clumps of two metres within wider patches */
function findDandelions(at: Node<'vec2'>) {
  return smoothstep(-0.1, 0.55, mx_noise_float(at.mul(0.5).add(51)).mul(0.7).add(mx_noise_float(at.mul(0.09).add(17)).mul(0.6)))
}

/** Blades stay put while the lawn follows the walker; keep anti-aliasing from smearing them */
const settle = Fn(([place]: [Node<'vec3'>]) => {
  const settled = place.toVar()
  positionPrevious.assign(settled)
  return settled
})
