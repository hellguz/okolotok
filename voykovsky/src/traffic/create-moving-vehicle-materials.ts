import { Mesh, MeshStandardNodeMaterial, Vector4, type MeshPhysicalNodeMaterial, type Node, type NodeFrame, type Texture } from 'three/webgpu'
import { attribute, float, Fn, max, mix, mx_noise_float, normalGeometry, normalLocal, positionGeometry, positionPrevious, positionView, select, sign, smoothstep, step, texture, uniform, uv, varying, vec2, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import type { VehicleShape } from '../geometry/create-vehicle-shape'
import type { VehicleBuild } from '../geometry/vehicle-body'
import type { createVehicleMaps } from '../materials/create-vehicle-maps'
import { createVehicleMaterials } from '../materials/create-vehicle-materials'
import { modelCopies } from '../materials/model-copies'
import { markMover } from '../rendering/mark-mover'

type Lamps = VehicleShape['body']['lamps']['front']
type MeasureName = (typeof measureNames)[number]
type Read = (name: MeasureName) => Node<'float'>

/** What differs between the bodies of driving vehicles: the picture with their lamp covers and their measures in metres, in fours. Every material carries its own in userData.driving */
interface Driving { colour: Texture; packs: Vector4[] }

/** Heights about which the body leans on its springs, and metres from the outside of a tyre to the axis about which it steers */
const springHeight = 0.35
const steerInset = 0.13
const place = attribute<'vec4'>('place', 'vec4')
const before = attribute<'vec4'>('before', 'vec4')
const lean = attribute<'vec4'>('lean', 'vec4')
const wheels = attribute<'vec4'>('wheels', 'vec4')
const lamps = attribute<'vec4'>('lamps', 'vec4')
const look = attribute<'vec2'>('look', 'vec2')
const wheel = attribute<'vec2'>('wheel', 'vec2')
const chance = attribute<'vec4'>('finish', 'vec4').w
/** Numbers per car for the pixels, packed: the graphics chip hands over sixteen at most, and the lacquer takes most of them */
const shining = varying(lamps)
const looking = varying(vec2(wheel.y.mul(look.x), look.y))
const snowColour = vec3(0.78, 0.8, 0.83)
/** Mean colour of a turning wheel, whose spokes nobody can tell apart */
const spokes = vec3(0.075, 0.077, 0.08)
const red = vec3(1, 0.035, 0.012)
const amber = vec3(1, 0.32, 0.015)
const warmWhite = vec3(1, 0.86, 0.66)
/** The measures of a body in the order in which its materials carry them: wheels, lamps at the front and at the tail, and the snow on the roof */
const measureNames = ['radius', 'front', 'rear', 'pivot', 'headAlong', 'headAcross', 'headLow', 'headHigh', 'tailAlong', 'tailAcross', 'tailLow', 'tailHigh', 'spotAcross', 'spotHigh', 'outerFront', 'outerRear', 'upperTail', 'snowLow', 'snowEdge', 'snowFull'] as const
/** Models that are dressed for driving, which the copies for every body follow */
const dressed = new WeakSet<object>()

interface Input { maps: ReturnType<typeof createVehicleMaps>; shape: VehicleShape; build: VehicleBuild; environment: Environment }

/** The materials of parked cars for driving ones: places, turning wheels, lamps, somebody at the wheel, rain on them, and a rest of snow on some roofs. Like the parked ones, all bodies share the nodes of a model, which reads the measures per drawn object, so that the shader is only written once */
export function createMovingVehicleMaterials({ maps, shape, build, environment }: Input) {
  const { close, distant } = createVehicleMaterials({ maps, shape, build, hasDriver: true })
  const driving: Driving = { colour: maps.colour, packs: pack(measure(shape)) }
  for (const material of [close, distant]) {
    const model = modelCopies.modelOf(material)
    if (!(model instanceof MeshStandardNodeMaterial)) throw new Error('The materials of vehicles are copies of a model')
    if (!dressed.has(model)) dress({ material: model, maps, environment, isClose: material === close })
    dressed.add(model)
    modelCopies.follow(material)
    material.userData.driving = driving
    material.userData.staysBare = true
  }
  return { close, distant }
}

function measure(shape: VehicleShape): Record<MeasureName, number> {
  const { body, body: { lamps: { front, rear }, wheel } } = shape
  const [ahead, behind] = [findCorner({ shape, lamp: front, isFront: true }), findCorner({ shape, lamp: rear, isFront: false })]
  return {
    radius: wheel.radius,
    front: wheel.front,
    rear: wheel.rear,
    pivot: shape.sideAt(wheel.front, wheel.radius + wheel.arch).z - steerInset,
    headAlong: ahead.x - front.reach,
    headAcross: front.inner,
    headLow: front.low,
    headHigh: front.high,
    tailAlong: behind.x + rear.reach,
    tailAcross: body.tail === 'pillar' ? behind.z - rear.inner : rear.inner,
    tailLow: rear.low,
    tailHigh: rear.high,
    // the low beam is one bright spot, the rest of the cover only scatters a little
    spotAcross: front.inner + (ahead.z - front.inner) * 0.45,
    spotHigh: (front.low + front.high) / 2,
    outerFront: ahead.z - 0.1,
    outerRear: behind.z - 0.09,
    upperTail: (rear.low + rear.high) / 2,
    snowLow: body.screen.top - 0.06,
    snowEdge: body.width / 2 - 0.12,
    snowFull: body.width / 2 - 0.4,
  }
}

/** The measures in fours, so that few values are set for each drawn object */
function pack(measures: Record<MeasureName, number>) {
  const values = measureNames.map((name) => measures[name])
  return Array.from({ length: Math.ceil(values.length / 4) }, (_, i) => new Vector4().fromArray([...values.slice(i * 4, i * 4 + 4), 0, 0, 0]))
}

/** Values of the body that is being drawn */
function readDriving({ object }: NodeFrame): Driving {
  const driving: Driving | undefined = object instanceof Mesh ? object.material.userData.driving : undefined
  if (!driving) throw new Error('A material of driving vehicles needs userData.driving')
  return driving
}

/** Measures of the body that is being drawn */
function createReader(): Read {
  const parts = Array.from({ length: Math.ceil(measureNames.length / 4) }, (_, i) => spread(uniform(new Vector4()).onObjectUpdate((frame) => readDriving(frame).packs[i]))).flat()
  return (name) => parts[measureNames.indexOf(name)]
}

function spread(four: Node<'vec4'>) {
  return [four.x, four.y, four.z, four.w]
}

function dress({ material, maps, environment: { uniforms }, isClose }: { material: MeshPhysicalNodeMaterial | MeshStandardNodeMaterial; maps: Input['maps']; environment: Environment; isClose: boolean }) {
  const { colorNode, roughnessNode, metalnessNode } = material
  if (!isVector(colorNode) || !isNumber(roughnessNode) || !isNumber(metalnessNode)) throw new Error('The materials of vehicles have lost a part')
  const read = createReader()
  // the picture of the body that is being drawn; the node follows itself, see follow() in materials/create-vehicle-materials.ts
  const sheet = texture(maps.colour, uv())
  sheet.onObjectUpdate((frame) => { sheet.value = readDriving(frame).colour })
  const snow = roofSnow(read).toVar()
  const wet = uniforms.wetness.clamp().mul(snow.oneMinus())
  const own = mix(colorNode, spokes, looking.x)
  // dirt and rubber drink water, lacquer only shines more
  material.colorNode = mix(own.mul(mix(float(1), float(0.72), wet)), snowColour, snow)
  material.roughnessNode = mix(roughnessNode.mul(mix(float(1), float(0.5), wet)), float(0.95), snow)
  material.metalnessNode = metalnessNode.mul(snow.oneMinus())
  if ('clearcoatNode' in material && isNumber(material.clearcoatNode)) material.clearcoatNode = material.clearcoatNode.mul(snow.oneMinus())
  material.emissiveNode = glow({ mask: sheet.a, read, isClose })
  material.positionNode = drive(read)
  material.mrtNode = markMover()
  material.userData.staysBare = true
}

/** Wheels turn and steer, the body leans on its springs, and all of it stands on the road */
function drive(read: Read) {
  const measures = { radius: read('radius'), front: read('front'), rear: read('rear'), pivot: read('pivot') }
  return Fn(() => {
    const now = pose({ at: place, turn: wheels.xy, measures })
    positionPrevious.assign(pose({ at: before, turn: wheels.zw, measures }).position)
    normalLocal.assign(now.normal)
    return now.position
  })()
}

interface Measures { radius: Node<'float'>; front: Node<'float'>; rear: Node<'float'>; pivot: Node<'float'> }

function pose({ at, turn, measures: { radius, front, rear, pivot } }: { at: Node<'vec4'>; turn: Node<'vec2'>; measures: Measures }) {
  const isWheel = wheel.x.abs()
  const isFront = step(0.5, wheel.x)
  const p = positionGeometry
  const n = normalGeometry
  const centre = vec3(mix(rear, front, isFront), radius, sign(p.z).mul(pivot))
  const [spin, steer] = [turn.x, turn.y.mul(isFront)]
  const rolled = steered(spun(p.sub(centre), spin), steer).add(centre)
  const [pitch, roll] = [lean.z, lean.w]
  const high = p.y.sub(springHeight)
  const sprung = vec3(p.x.sub(high.mul(pitch)), p.y.add(p.x.mul(pitch)).sub(p.z.mul(roll)), p.z.add(high.mul(roll)))
  const stood = mix(sprung, rolled, isWheel)
  const direction = mix(n, steered(spun(n, spin), steer), isWheel)
  return { position: turned(tilted(stood), at.w).add(at.xyz), normal: turned(tilted(direction), at.w).normalize() }
}

/** On the slope of the ground */
function tilted(p: Node<'vec3'>) {
  return vec3(p.x.sub(p.y.mul(lean.x)), p.y.add(p.x.mul(lean.x)).sub(p.z.mul(lean.y)), p.z.add(p.y.mul(lean.y)))
}

/** About the axle, forward */
function spun(p: Node<'vec3'>, angle: Node<'float'>) {
  const [cos, sin] = [angle.cos(), angle.sin()]
  return vec3(p.x.mul(cos).add(p.y.mul(sin)), p.y.mul(cos).sub(p.x.mul(sin)), p.z)
}

/** About the upright axis, to the right */
function steered(p: Node<'vec3'>, angle: Node<'float'>) {
  const [cos, sin] = [angle.cos(), angle.sin()]
  return vec3(p.x.mul(cos).sub(p.z.mul(sin)), p.y, p.x.mul(sin).add(p.z.mul(cos)))
}

function turned(p: Node<'vec3'>, angle: Node<'float'>) {
  const [cos, sin] = [angle.cos(), angle.sin()]
  return vec3(p.x.mul(cos).add(p.z.mul(sin)), p.y, p.z.mul(cos).sub(p.x.mul(sin)))
}

/** Light of the lamps, on the painted lamp covers */
function glow({ mask, read, isClose }: { mask: Node<'float'>; read: Read; isClose: boolean }) {
  const p = positionGeometry
  const across = p.z.abs()
  const distance = positionView.z.negate()
  // from afar the small pictures of the texture no longer know the covers, and a lamp dazzles beyond its size
  const cover = max(smoothstep(0.3, 0.12, mask.sub(0.502).abs()), smoothstep(18, 40, distance))
  const dazzle = mix(float(1), float(3.5), smoothstep(35, 150, distance))
  const head = step(read('headAlong'), p.x).mul(inLamp({ across: read('headAcross'), low: read('headLow'), high: read('headHigh') }))
  const tail = step(p.x, read('tailAlong')).mul(inLamp({ across: read('tailAcross'), low: read('tailLow'), high: read('tailHigh') }))
  const spot = vec2(across.sub(read('spotAcross')), p.y.sub(read('spotHigh'))).length()
  const beam = smoothstep(0.075, 0.03, spot).mul(isClose ? 9 : 7).add(0.35)
  const side = select(p.z.greaterThan(0), shining.w, shining.z)
  const outer = { front: step(read('outerFront'), across), rear: step(read('outerRear'), across) }
  const isUpper = step(read('upperTail'), p.y)
  const blinkers = head.mul(outer.front).mul(2.2).add(tail.mul(max(outer.rear, 0.2)).mul(isUpper).mul(2.2)).mul(side)
  const white = warmWhite.mul(head.mul(beam).mul(shining.x))
  const redLight = red.mul(tail.mul(shining.y))
  return white.add(redLight).add(amber.mul(blinkers)).mul(cover).mul(dazzle)
}

function findCorner({ shape, lamp: { low, high }, isFront }: { shape: VehicleShape; lamp: Lamps; isFront: boolean }) {
  return shape.seamAt({ isFront, y: (low + high) / 2 })
}

/** 1 on the cover of a lamp, which runs from its inner edge round the corner and a little along the side: here between its inner edge and its lower and upper one */
function inLamp({ across, low, high }: { across: Node<'float'>; low: Node<'float'>; high: Node<'float'> }) {
  const p = positionGeometry
  return step(across, p.z.abs()).mul(step(low, p.y)).mul(step(p.y, high))
}

/** What the driver has not swept off: patches in the middle of the roof, never on the panes */
function roofSnow(read: Read) {
  const p = positionGeometry.add(vec3(chance.mul(53), 0, chance.mul(17)))
  const patches = mx_noise_float(p.mul(vec3(1.7, 1, 2.3))).mul(0.35).add(mx_noise_float(p.mul(vec3(9, 1, 9))).mul(0.1))
  const isRoof = smoothstep(0.9, 0.97, normalGeometry.y).mul(step(read('snowLow'), positionGeometry.y))
  const edge = smoothstep(read('snowEdge'), read('snowFull'), positionGeometry.z.abs())
  return isRoof.mul(smoothstep(0.42, 0.55, looking.y.add(patches).mul(edge)))
}

function isNumber(node: Node | null): node is Node<'float'> {
  return node !== null
}

function isVector(node: Node | null): node is Node<'vec3'> {
  return node !== null
}
