import { FrontSide, Mesh, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, Vector4, type Node, type NodeFrame } from 'three/webgpu'
import { attribute, cameraPosition, float, Fn, max, min, mix, mx_noise_float, normalView, positionGeometry, positionLocal, positionPrevious, positionView, positionWorld, select, sign, smoothstep, step, texture, uniform, uv, varying, vec2, vec3 } from 'three/tsl'
import type { VehicleShape } from '../geometry/create-vehicle-shape'
import { plateStep, vehicleAtlasSize, vehicleTiles } from '../geometry/vehicle-atlas'
import type { VehicleBuild } from '../geometry/vehicle-body'
import type { createVehicleMaps } from './create-vehicle-maps'
import { mipBias } from './mip-bias'
import { modelCopies } from './model-copies'
import { steepest } from './paint-sheet'

type Maps = ReturnType<typeof createVehicleMaps>

interface Input { maps: Maps; shape: VehicleShape; build: VehicleBuild; /** Somebody sits at the wheel */ hasDriver?: boolean }

/** What differs between the builds of vehicles: their pictures and their measures in metres. Every material carries its own in userData.vehicle */
interface Vehicle { maps: Maps; /** The measures in fours, so that few values are set for each drawn object */ packs: Vector4[]; /** Where the rows of seats stand, four at most */ seats: Vector4 }
type MeasureName = (typeof measureNames)[number]
type Read = (name: MeasureName) => Node<'float'>

/** Per car: paint is its colour; finish holds metallic share, dirt, heading and a random value */
const paint = attribute<'vec3'>('paint', 'vec3')
const finish = attribute<'vec4'>('finish', 'vec4')
const dust = vec3(0.15, 0.135, 0.115)
/** The measures of a build in the order in which its materials carry them */
const measureNames = ['top', 'blindLow', 'dustLow', 'dirtLow', 'end', 'middle', 'wall', 'roof', 'low', 'rear', 'front', 'hasRearGlass', 'glazedTo', 'driver', 'shelfFrom', 'wheel'] as const
/** The first materials of vehicles, which those of all builds are copies of: one for each number of rows of seats up close, one for all from afar. Parked and driven ones have their own, as only the parked ones get the cover of the weather (weather/cover-scene.ts) */
const models = { close: new Map<string, MeshPhysicalNodeMaterial>(), distant: new Map<boolean, MeshStandardNodeMaterial>() }

/** Materials of one build of a vehicle: lacquer, glass with the cabin behind it and road film up close, a cheap version for distant ones. All builds share the nodes of a model, which reads pictures and measures per drawn object, so that the shader is only written once */
export function createVehicleMaterials({ maps, shape, build, hasDriver = false }: Input) {
  const { seats } = shape.body
  const name = `${seats.length} ${hasDriver}`
  const close = models.close.get(name) ?? createClose({ maps, rows: seats.length, hasDriver })
  models.close.set(name, close)
  const distant = models.distant.get(hasDriver) ?? createDistant(maps)
  models.distant.set(hasDriver, distant)
  if (seats.length > 4) throw new Error('A vehicle has four rows of seats at most')
  const vehicle: Vehicle = { maps, packs: pack(measure({ shape, build })), seats: new Vector4().fromArray([...seats, 0, 0, 0, 0]) }
  return { close: modelCopies.copy({ model: close, values: { vehicle } }), distant: modelCopies.copy({ model: distant, values: { vehicle } }) }
}

function measure({ shape: { body }, build }: { shape: VehicleShape; build: VehicleBuild }): Record<MeasureName, number> {
  const { foot, top } = body.screen
  return {
    top,
    blindLow: body.blind.low,
    dustLow: body.blind.low - 0.1,
    dirtLow: body.blind.low - 0.05,
    end: -body.length / 2,
    middle: (foot + top) / 2,
    wall: body.width / 2 - 0.1,
    roof: top - 0.02,
    low: body.blind.low - 0.55,
    rear: build.bulkhead ?? body.cabinEnd ?? -body.length / 2 + 0.12,
    front: body.panes.door[0][0],
    hasRearGlass: build.hasRearGlass ? 1 : 0,
    glazedTo: build.glazedTo,
    driver: body.seats[0] + 0.16,
    shelfFrom: body.panes.quarter - 0.1,
    wheel: body.panes.quarter - 0.2,
  }
}

/** Values of the build that is being drawn; asks the mesh for its material, as shadows and the view of all edges draw with one of their own */
function readVehicle({ object }: NodeFrame): Vehicle {
  const vehicle: Vehicle | undefined = object instanceof Mesh ? object.material.userData.vehicle : undefined
  if (!vehicle) throw new Error('A material of vehicles needs userData.vehicle')
  return vehicle
}

/** The measures in fours */
function pack(measures: Record<MeasureName, number>) {
  const values = measureNames.map((name) => measures[name])
  return Array.from({ length: Math.ceil(values.length / 4) }, (_, i) => new Vector4().fromArray([...values.slice(i * 4, i * 4 + 4), 0, 0, 0]))
}

/** Measures of the build that is being drawn */
function createReader(): Read {
  const parts = Array.from({ length: Math.ceil(measureNames.length / 4) }, (_, i) => spread(uniform(new Vector4()).onObjectUpdate((frame) => readVehicle(frame).packs[i]))).flat()
  return (name) => parts[measureNames.indexOf(name)]
}

function spread(four: Node<'vec4'>) {
  return [four.x, four.y, four.z, four.w]
}

/** Lets a read of a picture show that of the build that is being drawn. The node that reads must follow itself, as the page skips the work per object for all it does not know to change (rendering/quiet-refresh.ts) */
function follow<Read extends { value: unknown; onObjectUpdate: (update: (frame: NodeFrame) => void) => unknown }>({ read, name }: { read: Read; name: keyof Maps }) {
  read.onObjectUpdate((frame) => { read.value = readVehicle(frame).maps[name] })
  return read
}

function createClose({ maps, rows, hasDriver }: { maps: Maps; rows: number; hasDriver: boolean }) {
  const material = new MeshPhysicalNodeMaterial()
  const read = createReader()
  material.userData.isSleek = true
  material.userData.carTop = read('top')
  const at = plateUv()
  const base = follow({ read: texture(maps.colour, at).bias(mipBias), name: 'colour' })
  const surface = follow({ read: texture(maps.finish, at).bias(mipBias), name: 'finish' })
  const slope = follow({ read: texture(maps.slope, at).bias(mipBias), name: 'slope' })
  const [rough, metal, glass, lacquer] = [surface.r, surface.g, glassShare(base.a), paintShare(base.a)]
  material.userData.panes = { glass, low: read('blindLow'), top: read('top') }
  const dirt = roadDirt(read)
  const own = mix(base.rgb, paint.mul(base.rgb.div(0.216)), lacquer)
  const clean = mix(own, interior({ maps, read, rows, hasDriver }), glass)
  // wipers and hands keep the glass cleaner than the metal around it
  const film = dirt.mul(glass.mul(0.85).oneMinus())
  material.colorNode = mix(clean, dust, film)
  material.metalnessNode = mix(metal, finish.x, lacquer).mul(film.oneMinus())
  material.roughnessNode = mix(mix(rough, mix(float(0.55), float(0.38), finish.x), lacquer), float(0.9), film)
  // lacquer, glass and lamp covers share the glossy top layer
  const cover = max(max(lacquer, glass), step(rough, 0.2).mul(metal.oneMinus()))
  material.clearcoatNode = cover.mul(film.mul(1.3).oneMinus().clamp())
  material.clearcoatRoughnessNode = film.mul(0.4).add(0.035)
  // the lacquer has its own normal, without it pressed metal would look flat under the gloss
  const normal = pressed({ slope: slope.rg, at }).toVar()
  material.normalNode = normal
  material.clearcoatNormalNode = normal
  material.positionNode = settle()
  return material
}

function createDistant(maps: Maps) {
  const material = new MeshStandardNodeMaterial()
  const read = createReader()
  material.userData.isSleek = true
  material.userData.carTop = read('top')
  const base = follow({ read: texture(maps.colour).bias(mipBias), name: 'colour' })
  const surface = follow({ read: texture(maps.finish).bias(mipBias), name: 'finish' })
  material.userData.panes = { glass: glassShare(base.a), low: read('blindLow'), top: read('top') }
  const lacquer = paintShare(base.a)
  const own = mix(base.rgb, paint.mul(base.rgb.div(0.216)), lacquer)
  material.colorNode = mix(own, dust, smoothstep(read('dustLow'), 0.15, positionGeometry.y).mul(finish.y).mul(0.6))
  material.metalnessNode = mix(surface.g, finish.x.mul(0.8), lacquer)
  material.roughnessNode = mix(surface.r.max(0.12), float(0.3), lacquer)
  material.positionNode = settle()
  // casting from the lit side keeps light from leaking in between the sills and the ground
  material.shadowSide = FrontSide
  return material
}

/** The mask of the colour picture: 1 paint, 0 glass, everything else in the middle */
function paintShare(mask: Node<'float'>) {
  return mask.sub(0.502).mul(2.01).clamp()
}

function glassShare(mask: Node<'float'>) {
  return float(0.502).sub(mask).mul(2).clamp()
}

/** Direction of pressed sheet metal: the painted slopes, in metres per pixel, laid onto the surface */
function pressed({ slope, at }: { slope: Node<'vec2'>; at: Node<'vec2'> }) {
  const perPixel = slope.sub(128 / 255).mul((steepest * 255) / 127)
  const pixel = at.mul(vec2(vehicleAtlasSize.width, vehicleAtlasSize.height))
  const [right, down] = [positionView.dFdx(), positionView.dFdy()]
  const [first, second] = [down.cross(normalView), normalView.cross(right)]
  const area = right.dot(first)
  const [riseRight, riseDown] = [perPixel.dot(pixel.dFdx()), perPixel.dot(pixel.dFdy())]
  return area.abs().mul(normalView).sub(sign(area).mul(first.mul(riseRight).add(second.mul(riseDown)))).normalize()
}

/** Vehicles take one of four painted number plates, chosen by their random value */
function plateUv() {
  const { width, height } = vehicleAtlasSize
  const { left, bottom, height: tall } = vehicleTiles.plate
  const isPlate = step(left / width, uv().x).mul(step((bottom - tall - 3) / height, uv().y))
  const pick = finish.w.mul(3.999).floor()
  const shift = vec2(pick.mod(2).mul(plateStep.x / width), pick.div(2).floor().mul(plateStep.y / height))
  return varying(uv().add(shift.mul(isPlate)))
}

/** Road film: thick along the lower edge, thinning out below the windows, and dust drawn onto the upright tail */
function roadDirt(read: Read) {
  const p = positionGeometry.add(vec3(finish.w.mul(37), 0, 0))
  const clouds = mx_noise_float(p.mul(vec3(2.2, 3.5, 2.2))).mul(0.5).add(0.5)
  const grain = mx_noise_float(p.mul(vec3(14, 6, 14))).mul(0.5).add(0.5)
  const low = smoothstep(read('dirtLow'), 0.2, positionGeometry.y.add(clouds.mul(0.3)))
  const end = read('end')
  const tail = smoothstep(end.add(0.22), end.add(0.1), positionGeometry.x).mul(clouds.mul(0.5).add(0.5)).mul(0.36)
  return low.pow(1.4).mul(grain.mul(0.45).add(0.55)).mul(0.95).add(clouds.mul(grain).mul(0.12)).add(tail).mul(finish.y).clamp()
}

/** Colour seen through a window: the ray is followed to the seats, the dashboard, the bulkhead and the windows on the other side */
const interior = ({ maps, read, rows, hasDriver }: { maps: Maps; read: Read; /** Rows of seats */ rows: number; hasDriver: boolean }) => Fn(() => {
  const [cos, sin] = [finish.z.cos(), finish.z.sin()]
  const ray = positionWorld.sub(cameraPosition).normalize()
  const d = vec3(ray.x.mul(cos).sub(ray.z.mul(sin)), ray.y, ray.x.mul(sin).add(ray.z.mul(cos))).toVar()
  const p = varying(positionGeometry).toVar()
  const [wall, belt, roof, low, rear, front] = [read('wall'), read('blindLow'), read('roof'), read('low'), read('rear'), read('front')]
  const toSide = wallDistance({ from: p.z, along: d.z, low: wall.negate(), high: wall })
  const toLevel = select(d.y.lessThan(-0.001), low.sub(p.y).div(d.y), select(d.y.greaterThan(0.001), roof.sub(p.y).div(d.y).max(0.02), float(99)))
  const toEnd = wallDistance({ from: p.x, along: d.x, low: rear, high: front })
  const reach = min(min(toSide, toLevel), toEnd)
  const hit = p.add(d.mul(reach))
  const isEnd = toEnd.lessThan(toSide)
  const tile = select(isEnd, select(d.x.greaterThan(0), tileUv('front', hit.z.abs(), read('middle')), tileUv('rear', hit.z.abs(), hit.y)), tileUv('side', hit.x, hit.y))
  // closed panels and bulkheads have no window where the shared picture shows one
  const isGlazed = select(isEnd, select(d.x.greaterThan(0), float(1), read('hasRearGlass')), step(read('glazedTo'), hit.x))
  const isOpen = glassShare(follow({ read: texture(maps.colour, tile).level(float(2)), name: 'colour' }).a).mul(isGlazed).mul(step(reach, toLevel.sub(0.001)))
  const outside = mix(vec3(0.03, 0.031, 0.03), vec3(0.075, 0.084, 0.09), smoothstep(-0.15, 0.15, d.y))
  const lining = mix(vec3(0.006), mix(vec3(0.011, 0.011, 0.011), vec3(0.03, 0.03, 0.028), step(roof.sub(0.03), hit.y)), step(belt.sub(0.1), hit.y))
  let seen: Node<'vec3'> = mix(lining, outside, isOpen)
  const seats = spread(uniform(new Vector4()).onObjectUpdate((frame) => readVehicle(frame).seats)).slice(0, rows)
  for (const x of seats) {
    const travel = x.sub(p.x).div(d.x)
    const at = p.add(d.mul(travel))
    const isBetween = step(0, travel).mul(step(travel, reach))
    seen = mix(seen, vec3(0.018, 0.018, 0.019), seat(vec2(at.z.abs().sub(0.42), at.y.sub(belt))).mul(isBetween))
  }
  let hidden: Node<'float'> = float(0)
  if (hasDriver) {
    const seated = vec3(read('driver'), belt, -0.42)
    const [chest, head] = [{ centre: seated.add(vec3(0, -0.13, 0)), radii: vec3(0.13, 0.27, 0.22) }, { centre: seated.add(vec3(0.04, 0.24, 0)), radii: vec3(0.1, 0.13, 0.085) }]
    const cloth = mix(vec3(0.012, 0.013, 0.017), vec3(0.05, 0.045, 0.04), finish.w.mul(7).fract())
    const [trunk, face] = [isRound({ p, d, reach, ...chest }).toVar(), isRound({ p, d, reach, ...head }).toVar()]
    seen = mix(mix(seen, cloth, trunk), vec3(0.075, 0.05, 0.038), face)
    // from behind, the driver and the backrest stand before the steering wheel
    const back = p.add(d.mul(seats[0].sub(p.x).div(d.x)))
    hidden = max(max(trunk, face), seat(vec2(back.z.abs().sub(0.42), back.y.sub(belt)))).mul(step(0, d.x))
  }
  // dashboard: a grey shelf under the windscreen, and the steering wheel on the left
  const shelf = belt.add(0.03)
  const down = shelf.sub(p.y).div(d.y)
  const onShelf = p.add(d.mul(down))
  const isShelf = step(0, down).mul(step(down, reach.add(0.3))).mul(step(read('shelfFrom'), onShelf.x))
  seen = mix(seen, vec3(0.024, 0.025, 0.026), isShelf)
  const toWheel = read('wheel').sub(p.x).div(d.x)
  const rim = p.add(d.mul(toWheel))
  const ring = vec2(rim.z.add(0.42), rim.y.sub(belt).mul(1.15)).length().sub(0.17).abs()
  return mix(seen, vec3(0.008), smoothstep(0.022, 0.014, ring).mul(step(0, toWheel)).mul(step(toWheel, reach)).mul(hidden.oneMinus()))
})()

/** 1 where the ray meets an ellipsoid before it ends */
function isRound({ p, d, reach, centre, radii }: { p: Node<'vec3'>; d: Node<'vec3'>; reach: Node<'float'>; centre: Node<'vec3'>; radii: Node<'vec3'> }) {
  const [from, way] = [p.sub(centre).div(radii), d.div(radii)]
  const travel = from.dot(way).negate().div(way.dot(way))
  return smoothstep(1.05, 0.92, from.add(way.mul(travel)).length()).mul(step(0, travel)).mul(step(travel, reach))
}

/** Backrest and headrest silhouette around the middle of a seat, height from the lower window edge */
function seat(p: Node<'vec2'>) {
  const back = p.sub(vec2(0, -0.12)).abs().sub(vec2(0.17, 0.28)).max(0).length()
  const head = p.sub(vec2(0, 0.31)).abs().sub(vec2(0.08, 0.05)).max(0).length()
  return max(smoothstep(0.08, 0.06, back), smoothstep(0.05, 0.035, head))
}

function wallDistance({ from, along, low, high }: { from: Node<'float'>; along: Node<'float'>; low: Node<'float'>; high: Node<'float'> }) {
  const distance = select(along.greaterThan(0), high.sub(from), low.sub(from)).div(along)
  return max(distance, 0.02)
}

function tileUv(name: 'side' | 'front' | 'rear', across: Node<'float'>, up: Node<'float'>) {
  const { left, bottom, scale, originX, originY } = vehicleTiles[name]
  return vec2(across.sub(originX).mul(scale).add(left).div(vehicleAtlasSize.width), up.sub(originY).mul(-scale).add(bottom).div(vehicleAtlasSize.height))
}

/** Cars change instance slots when detail is re-sorted; without this, anti-aliasing would see them jump */
const settle = Fn(() => {
  positionPrevious.assign(positionLocal)
  return positionLocal
})
