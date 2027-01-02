import { AddEquation, CustomBlending, DoubleSide, NodeMaterial, OneFactor, OneMinusSrcAlphaFactor, type Node, type Vector2 } from 'three/webgpu'
import { attribute, cos, float, Fn, max, positionGeometry, select, sign, sin, smoothstep, varying, vec2, vec4, wgsl, wgslFn } from 'three/tsl'

/** Metres of snow around a sole that a step still packs a little, along and across it */
export const stampMargin = 0.1
/** How much of the loose snow beside its sole one step packs; many steps add up to a trodden path */
const packs = 0.14

/** Uneven crumbs of snow, -1 to 1, about as wide as a unit of the place. Not a product of waves, which would show as a chessboard */
const crumbs = wgsl(`fn crumbs(place: vec2f) -> f32 {
  let cell = floor(place);
  let part = place - cell;
  let ease = part * part * (3.0 - 2.0 * part);
  let chance = fract(sin(vec4f(cell.x, cell.x + 1.0, cell.x, cell.x + 1.0) * 12.9898 + vec4f(cell.y, cell.y, cell.y + 1.0, cell.y + 1.0) * 78.233) * 43758.5453);
  let rows = mix(chance.xz, chance.yw, ease.x);
  return mix(rows.x, rows.y, ease.y) * 2.0 - 1.0;
}`)

/** Height in metres of the ground around a sole after the step, 0 where it is untouched: a waisted sole with an arch, the crumbled rim, in deep snow the grooves of heel and tip. After press() in weather/add-footprints.ts */
const pressSole = wgslFn(`fn pressSole(place: vec2f, size: f32, depth: f32, soft: f32, drag: f32, seed: f32) -> f32 {
  let t = place.x / (size * 0.5);
  let bow = (t + 0.2) / 0.3;
  let half = size * 0.177 * (1.0 + t * 0.09 - 0.24 * exp(-bow * bow));
  let share = max(pow(pow(abs(t), 2.6) + pow(abs((place.y + t * 0.004) / half), 2.6), 1.0 / 2.6), 0.01);
  let start = fract(vec2f(seed * 0.731, seed * 0.417)) * 60.0;
  let crumble = crumbs(place * 34.0 + start) + 0.4 * crumbs(place.yx * 71.0 + start);
  var out = select((1.0 - 1.0 / share) * length(place), (share - 1.0) * half, share < 1.0);
  out = out + crumble * min(soft, 0.02) * 0.3;
  let inside = smoothstep(0.5, -0.5, out / soft);
  let beyond = abs(place.x) - size * 0.42;
  let groove = select(0.0, 0.42 * smoothstep(half * 0.95 + 0.012, half * 0.35, abs(place.y) + crumble * min(soft, 0.02) * 0.5) * smoothstep(drag, 0.0, beyond), drag > 0.01 && beyond > 0.0);
  let instep = (place.x + size * 0.1) / (size * 0.117);
  let arch = 0.22 * exp(-instep * instep);
  let ring = (out - soft * 1.25) / (soft * 1.1 + 0.005);
  let rim = min(depth * 0.22, 0.02) * exp(-ring * ring) * max(0.75 + crumble * 0.4, 0.0) * (1.0 - groove * 2.0);
  let tread = select(0.0, 0.0011 * sin(place.x * 209.0 + abs(place.y) * 60.0) * smoothstep(-0.004, -0.014, out), soft < 0.02);
  return -depth * max(inside * (1.0 - arch), groove) + rim * (1.0 - inside) + tread;
}`, [crumbs])

/** Draws one print per instance into the picture of the prints: place holds x, z, turn and length, look the strength (below 0 for right feet), depth, softness and drag */
export function createStampMaterial({ middle, reach, texel }: { middle: Node<'vec2'> & { value: Vector2 }; reach: number; texel: number }) {
  const material = new NodeMaterial()
  material.name = 'prints'
  material.side = DoubleSide
  material.depthTest = false
  material.depthWrite = false
  material.transparent = true
  // each print covers older ones by its share
  Object.assign(material, { blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor })
  const place = attribute<'vec4'>('place', 'vec4')
  const look = attribute<'vec4'>('look', 'vec4')
  // along the sole and towards its outer side, metres
  const sideways = sign(look.x)
  const half = vec2(place.w.mul(0.5).add(look.w).add(stampMargin), place.w.mul(0.18).add(stampMargin))
  const local = varying(positionGeometry.xy.mul(half))
  const ahead = vec2(sin(place.z), cos(place.z))
  const aside = vec2(cos(place.z), sin(place.z).negate()).mul(sideways)
  const spot = place.xy.add(ahead.mul(positionGeometry.x).mul(half.x)).add(aside.mul(positionGeometry.y).mul(half.y)).sub(middle).div(reach)
  material.vertexNode = vec4(spot.x, spot.y.negate(), 0, 1)
  const [turn, shape, strength] = [varying(vec4(ahead, aside)), varying(vec4(place.w, look.yzw)), varying(look.x.abs())]
  const seed = varying(place.x.mul(3.7).add(place.y.mul(5.3)))
  material.fragmentNode = Fn(() => {
    const height = measureSole({ place: local, shape, seed })
    const isMark = shape.y.lessThanEqual(0)
    const rise = vec2(measureSole({ place: local.add(vec2(texel * 0.7, 0)), shape, seed }).sub(height), measureSole({ place: local.add(vec2(0, texel * 0.7)), shape, seed }).sub(height)).div(texel * 0.7).toVar()
    const slope = turn.xy.mul(rise.x).add(turn.zw.mul(rise.y)).negate().toVar()
    slope.divAssign(slope.dot(slope).add(1).sqrt())
    const known = max(shape.y, 0.004)
    const pressed = height.negate().div(known).clamp()
    const raised = height.div(known.mul(0.22).min(0.02)).clamp()
    const edge = half.sub(local.abs())
    const packed = smoothstep(0, stampMargin, varying(edge.x)).mul(smoothstep(0, stampMargin, varying(edge.y))).mul(packs)
    // the same sole without depth, for the wet marks
    const sole = smoothstep(0.2, 0.6, measureSole({ place: local, shape: vec4(shape.x, 1, 0.012, 0), seed }).negate())
    const covered = max(max(smoothstep(0.05, 0.5, pressed), raised.mul(0.8)), packed)
    const deep = known.div(0.12).clamp().sqrt()
    const level = float(0.5).sub(pressed.mul(deep).mul(0.5)).add(raised.mul(0.2))
    const share = select(isMark, sole, covered).mul(strength).toVar()
    return vec4(select(isMark, vec2(0.5), slope.mul(0.5).add(0.5)), select(isMark, float(1), level), 1).mul(share)
  })()
  return material
}

/** Height at metres along and across the sole; shape holds length, depth, softness and drag. A variable, because the types of three do not know what a function in WGSL returns */
function measureSole({ place, shape, seed }: { place: Node<'vec2'>; shape: Node<'vec4'>; seed: Node<'float'> }) {
  const height = float(0).toVar()
  height.assign(pressSole({ place, size: shape.x, depth: shape.y, soft: shape.z, drag: shape.w, seed }))
  return height
}
