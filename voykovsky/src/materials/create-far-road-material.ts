import { MeshStandardNodeMaterial, type Node } from 'three/webgpu'
import { attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, float, floor, Fn, fract, fwidth, int, mat3, max, min, mix, positionGeometry, positionLocal, sin, smoothstep, step, texture, uv, vec2, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { addFarFrost } from './add-far-frost'
import { dullSheen } from './dull-sheen'
import { fadeIntoSky } from './fade-into-sky'
import { findRoadClear } from './find-road-clear'
import { findRoadCover } from './find-road-cover'
import { findSaltFilm, saltColour } from './find-salt-film'
import { groundNoise } from './ground-noise'
import { snowLook, snowTileWidth } from './snow-look'
import { soaked } from './soaked'
import type { Variable } from './variable'
import { whereSeen } from './where-seen'

const [yardColour, streetColour, avenueColour] = [config.asphalt.yard, config.asphalt.street, config.asphalt.avenue].map(([r, g, b]) => vec3(r, g, b))
/** Metres from the middle of a lane to the middle of a tyre */
const tyre = 0.82
/** Half the track of a tyre and where it ends, in fresh snow and on a road worn clear, as in find-road-wear.ts */
const [narrowTrack, wideTrack] = [vec2(0.09, 0.37), vec2(0.5, 1.2)]
/** Dashes between lanes in metres, as painted in the area; width is half that of a line */
const dash = { length: 3, pitch: 12.05, width: 0.075, start: 3.4 }
/** Metres from the edge of a wide road to the line along it */
const fromEdge = 0.35
/** Half melted snow without dirt and full of soot, as in lay-snow.ts */
const [clearColour, slushColour] = [vec3(0.42, 0.435, 0.45), vec3(0.2, 0.188, 0.17)]
/** Share of the way to the camera by which roads move, because depth is too coarse far away to tell them from the ground */
const towardsCamera = 0.004

interface Pictures { broad: Node<'vec4'>; fine: Node<'vec4'> }
interface Ground { colour: Variable<'vec3'>; relief: Variable<'vec3'>; rough: Variable<'float'>; gloss: Variable<'float'> }

/** Roads beyond the mapped area (world/create-far-roads.ts): asphalt, lanes and paint without scans; ploughs, salt and wheels treat their snow as they do in the area. They begin where the baked map of the area ends */
export function createFarRoadMaterial({ halfX, halfZ, environment }: { halfX: number; halfZ: number; environment: Environment }) {
  const material = new MeshStandardNodeMaterial({ roughness: 0.95, transparent: true, depthWrite: false })
  // seen from straight above, for the map of shelters, a road that is moved would be a roof over the end of the mapped one
  const isPerspective = cameraProjectionMatrix.mul(vec4(0, 0, -1, 0)).w
  material.positionNode = mix(positionLocal, cameraPosition, isPerspective.mul(towardsCamera))
  const at = positionGeometry.xz
  const road = attribute<'vec4'>('road', 'vec4')
  const tile = environment.cover.tile
  const look = Fn(() => {
    const pictures = { broad: texture(tile, at.div(23)).depth(int(0)).toVar(), fine: texture(tile, at.div(snowTileWidth)).depth(int(0)).toVar() }
    const { damp, wetness } = environment.uniforms
    const busy = road.z.toVar()
    const wet = config.weather.hasWetness ? wetness : float(0)
    const tone = mix(mix(yardColour, streetColour, busy.min(1)), avenueColour, busy.sub(1).max(0))
    const worn = groundNoise(at.mul(0.35)).mul(0.1).add(groundNoise(vec2(uv().x.mul(1.4), uv().y.mul(0.04))).mul(0.12)).add(1)
    const dry = mix(tone, vec3(0.34, 0.34, 0.33), findPaint(road)).mul(worn).mul(damp.mul(-config.asphalt.damp).add(1))
    const ground = { colour: dry.mul(mix(float(1), float(soaked.asphalt), wet)).toVar(), relief: vec3(0, 1, 0).toVar(), rough: mix(float(0.9), float(0.36), wet).toVar(), gloss: float(1).toVar() }
    addFarFrost({ at, holds: float(0.2), ground, environment })
    if (config.weather.hasSnow) layRoadSnow({ road, ground, pictures, environment })
    return mat3(ground.colour, ground.relief.normalize(), vec3(ground.rough, ground.gloss, findShown({ road, fine: pictures.fine })))
  })().toVar()
  material.colorNode = look.mul(vec3(1, 0, 0))
  material.normalNode = cameraViewMatrix.transformDirection(look.mul(vec3(0, 1, 0)))
  const finish = look.mul(vec3(0, 0, 1)).toVar()
  material.roughnessNode = finish.x
  dullSheen({ material, gloss: finish.y })
  const beyond = max(at.x.abs().sub(halfX), at.y.abs().sub(halfZ))
  material.opacityNode = finish.z.mul(smoothstep(-0.8, 0, beyond)).mul(fadeIntoSky())
  return material
}

/** Opacity of a road: its edge is uneven, and an end that runs out breaks up in patches */
function findShown({ road, fine }: { road: Node<'vec4'>; fine: Node<'vec4'> }) {
  const inside = road.x.sub(uv().x.abs())
  const soft = fwidth(uv().x).max(0.12)
  return smoothstep(soft.negate(), soft, inside.add(fine.a.sub(0.5).mul(0.5))).mul(smoothstep(0, 0.6, road.w.sub(fine.a.mul(0.4))))
}

/** Share of paint: dashes between lanes, a double line where two directions meet and lines along the edges of the avenue. From afar it blends in before it would flicker */
function findPaint(road: Node<'vec4'>) {
  const lanes = road.y.abs().add(0.5).floor().toVar()
  const isStreet = step(0.5, road.z).mul(step(1.5, lanes))
  const across = uv().x.div(road.x.mul(2)).add(0.5).mul(lanes).toVar()
  const border = floor(across.add(0.5)).toVar()
  const width = road.x.mul(2).div(lanes)
  const beside = across.sub(border).abs().mul(width)
  const blur = fwidth(uv().x).max(0.02).toVar()
  const isInner = step(0.5, border).mul(step(border, lanes.sub(0.5)))
  const stripe = drawLine({ away: beside, blur })
  const part = fract(uv().y.sub(dash.start).div(dash.pitch))
  const dashed = step(part, dash.length / dash.pitch)
  // the middle of four lanes in two directions
  const isMiddle = step(road.y, 0).mul(step(3.5, lanes)).mul(step(border.sub(lanes.mul(0.5)).abs(), 0.1))
  const double = drawLine({ away: beside.sub(0.15).abs(), blur })
  const edges = drawLine({ away: road.x.sub(uv().x.abs()).sub(fromEdge).abs(), blur }).mul(step(1.5, road.z))
  return max(mix(stripe.mul(mix(dashed, float(dash.length / dash.pitch), smoothstep(1, 6, fwidth(uv().y)))), double, isMiddle).mul(isInner), edges).mul(isStreet).mul(mix(float(0.5), float(0.85), road.z.sub(1).clamp()))
}

/** A line whose share of a pixel stays right when it is thinner than one */
function drawLine({ away, blur }: { away: Node<'float'>; blur: Node<'float'> }) {
  return smoothstep(blur.mul(0.5).add(dash.width), float(dash.width).sub(blur.mul(0.5)), away).mul(min(float(dash.width * 2).div(blur), 1))
}

/** What laySnow() does on asphalt, with the tracks worked out from the lanes instead of the map of ways */
function layRoadSnow({ road, ground, pictures: { broad, fine }, environment }: { road: Node<'vec4'>; ground: Ground; pictures: Pictures; environment: Environment }) {
  const { snowCover, snowDepth, streetSnow, slush, wetness, snowDirt } = environment.uniforms
  const { colour, relief, rough, gloss } = ground
  whereSeen(snowCover, () => {
    const busy = road.z.toVar()
    const isStreet = smoothstep(0.35, 0.8, busy).toVar()
    const byKerb = smoothstep(1.1, 0, road.x.sub(uv().x.abs())).toVar()
    const clear = findRoadClear({ busy, environment })
    const wheels = findLaneWear({ road, clear, broad })
    const cover = findRoadCover({ wear: wheels.wear, depth: streetSnow, busy, clear, byKerb, fine, broad, environment })
    const laid = smoothstep(-0.004, 0.014, snowDepth.mul(broad.r.mul(0.9).add(0.55)).mul(0.5).sub(fine.r.mul(0.016)))
    const share = mix(laid, cover.bare.oneMinus(), isStreet).mul(snowCover).toVar()
    const wet = cover.bare.mul(isStreet).mul(snowCover).mul(wetness.oneMinus()).toVar()
    colour.mulAssign(wet.mul(-0.5).add(1))
    colour.assign(mix(colour, saltColour, findSaltFilm({ clear, wear: wheels.wear, broad, fine }).mul(wet)))
    rough.assign(mix(rough, float(0.42), wet))
    const slope = fine.gb.sub(0.5).mul(0.75).add(broad.gb.sub(0.5).mul(0.4)).toVar()
    const dirt = isStreet.mul(wheels.under.mul(0.42).add(0.3)).mul(broad.a.mul(0.7).add(0.65)).add(isStreet.mul(byKerb).mul(clear.mul(0.4).add(0.1)))
    const look = snowLook({ environment, shade: fine.r.mul(0.45).add(fine.a.mul(0.3)).add(broad.r.mul(0.25)), slope, dirt, pressed: float(0) })
    const soot = mix(clearColour, slushColour, snowDirt).mul(fine.a.mul(0.5).add(0.75))
    const soggy = cover.slushy.mul(isStreet).toVar()
    const melting = slush.mul(isStreet.mul(0.7).add(0.15)).toVar()
    colour.assign(mix(colour, mix(look.colour, soot, soggy.mul(0.8)).mul(melting.mul(0.45).oneMinus()), share))
    rough.assign(mix(rough, mix(float(0.88), float(0.4), max(melting, soggy.mul(0.6))), share))
    gloss.assign(mix(gloss, float(0.5), share))
    relief.assign(mix(relief, look.relief, min(share.mul(1.3), 1)))
  })
}

/** Snow pressed by wheels from the place in the lane, see find-road-wear.ts: 0 to about 1 in the middle of a track, and how much drips there from under cars */
function findLaneWear({ road, clear, broad }: { road: Node<'vec4'>; clear: Node<'float'>; broad: Node<'vec4'> }) {
  const lanes = road.y.abs().add(0.5).floor().max(1).toVar()
  // drivers wander a little, all of them at the same places
  const swing = sin(uv().y.mul(0.05)).mul(0.12).add(broad.r.sub(0.5).mul(0.3)).add(groundNoise(vec2(uv().x.mul(0.12), uv().y.mul(0.035))).mul(0.55))
  const inLane = uv().x.div(road.x.mul(2)).add(0.5).mul(lanes)
  const off = inLane.sub(floor(inLane.clamp(0, lanes.sub(0.001)))).sub(0.5).mul(road.x.mul(2).div(lanes)).add(swing).abs().toVar()
  const beside = off.sub(tyre).toVar()
  const track = mix(narrowTrack, wideTrack.mul(broad.a.sub(0.5).mul(0.8).add(1)), smoothstep(0, 1, clear.sqrt())).toVar()
  const many = smoothstep(track.y, track.x, beside.abs())
  const few = smoothstep(track.y, track.x, beside.add(broad.g.sub(0.5).mul(0.7)).add(0.1).abs()).mul(0.72)
  const lines = groundNoise(vec2(uv().x.mul(3.2), uv().y.mul(0.06))).mul(0.45).add(broad.b.sub(0.5).mul(0.5)).toVar()
  return { wear: max(many, few).add(lines).toVar(), under: smoothstep(0.7, -0.3, beside).mul(lines.add(0.8)).toVar() }
}
