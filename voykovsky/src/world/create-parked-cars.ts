import { BufferAttribute, BufferGeometry, Color, Frustum, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Sphere, Vector3, type Material, type PerspectiveCamera } from 'three/webgpu'
import { config } from '../config'
import type { Sight } from '../culling/sight'
import { isNear, type Circle } from '../preview/is-near'
import { createRandom } from '../geometry/create-random'
import { parkedVehicles } from '../geometry/parked-vehicles'
import type { VehicleBody, VehicleBuild } from '../geometry/vehicle-body'
import { VehicleModel } from '../geometry/vehicle-model'
import { carShadeSize } from '../materials/car-shade-size'
import { createCarShadeMaterial } from '../materials/create-car-shade-material'
import { createVehicleMaps } from '../materials/create-vehicle-maps'
import { createVehicleMaterials } from '../materials/create-vehicle-materials'
import { local } from '../place/local'
import type { Area, Point2 } from './area'
import { findCarCorners } from './find-car-corners'
import { groundHeight } from './ground-height'
import type { ParkedCarPixels } from './paint-parked-cars'

/** Content of public/data/parked-cars.json; every car is x, z, heading, body type, paint */
export interface ParkedCarData { cars: [number, number, number, number, number, number?, number?][] }

interface ParkedCarOptions { area: Area; data: ParkedCarData; pixels: ParkedCarPixels; circles?: Circle[] }

interface Paint { colour: string; metallic: number }

interface Car { position: Vector3; matrix: Matrix4; paint: Color; finish: [number, number, number, number] }

interface Level { mesh: InstancedMesh<BufferGeometry>; paint: InstancedBufferAttribute; finish: InstancedBufferAttribute; count: number }

interface Model { near: BufferGeometry; middle: BufferGeometry; far: BufferGeometry; close: Material; distant: Material }

interface Fleet { cars: Car[]; near: Level; middle: Level; far: Level; nearShadow: Level; ringShadow: Level }

/**
 * Cars standing along the curbs and in the car parks of the area.
 * The positions are inferred from the mapped streets and parking areas, not observed: no real car stood exactly there.
 * The pixels come from paintParkedCars() with the same data and circles.
 * Call update({ camera, sight }) every frame before the shadows; footprints are the corners of every car, for collisions.
 */
export function createParkedCars({ area, data, pixels, circles }: ParkedCarOptions) {
  return new ParkedCars({ area, data, pixels, circles })
}

/** Most Moscow cars are white, black, silver or grey; the order matches scripts/bake-parked-cars.py */
export const paints: Paint[] = [
  { colour: '#dcdddb', metallic: 0 }, { colour: '#0b0c0e', metallic: 0.25 }, { colour: '#a9adb0', metallic: 0.7 }, { colour: '#6d7175', metallic: 0.65 }, { colour: '#33363a', metallic: 0.55 },
  { colour: '#16294d', metallic: 0.5 }, { colour: '#7c1013', metallic: 0.15 }, { colour: '#8d8168', metallic: 0.55 }, { colour: '#2f6296', metallic: 0.45 }, { colour: '#1d3a2c', metallic: 0.4 },
  { colour: '#3d070a', metallic: 0.2 },
  { colour: local.cars.taxis.colour, metallic: 0.1 },
]
/** Metres up to which each detail level is used */
const detailReach = { near: 13, middle: 42 }
/** The same layers as the shadow-only trees in src/trees/forest.ts */
const layers = { visible: 0, nearShadow: 1, ringShadow: 2, areaShadow: 3 }
/** Length of a car's shadow and how far a shadow map may lag behind the walker */
const shadowReach = 14
const carReach = 3
/** Share of closed vans that are white whatever paint the list names, as on the streets around */
const whiteShare = 0.55
/** Metres between the ground and the dark patch under a car */
const shadeLift = 0.015
/** Name of the mesh of all patches, and of the reach they were laid out with in its userData; see fit-car-shades.ts */
export const carShades = 'car shades'

class ParkedCars extends Group {
  readonly footprints: Point2[][]
  /** Pictures of each vehicle type by its number, shared with driving cars */
  readonly maps = new Map<number, ReturnType<typeof createVehicleMaps>>()
  /** Outside of every model, where it stands and the random value of each car, for snow */
  readonly shapes: { geometry: BufferGeometry; places: Matrix4[]; chances: number[] }[]
  private fleets: Fleet[]
  private frustum = new Frustum()
  private projection = new Matrix4()
  private seenFrom = new Matrix4()
  private sphere = new Sphere(new Vector3(), carReach)

  constructor({ area, data, pixels, circles }: ParkedCarOptions) {
    super()
    const random = createRandom(23)
    const placed = data.cars.map((entry) => ({ body: entry[3], car: placeCar({ area, entry, random }) })).filter(({ car: { position: { x, z } } }) => isNear({ circles, points: [[x, z]] }))
    this.footprints = data.cars.map(findCarCorners)
    if (placed.length > 0) this.add(createShade(placed))
    this.fleets = parkedVehicles.flatMap(({ name, body, builds }, i) => {
      const cars = placed.filter((item) => item.body === i).map(({ car }) => car)
      const painted = pixels.get(i)
      if (!painted && cars.length > 0) throw new Error(`The textures of the ${name} have not been painted`)
      if (!painted) return []
      const maps = createVehicleMaps(painted)
      this.maps.set(i, maps)
      if (cars.length === 0) return []
      return this.addVehicles({ body, builds, cars, maps })
    })
    this.shapes = this.fleets.map(({ middle, cars }) => ({ geometry: middle.mesh.geometry, places: cars.map(({ matrix }) => matrix), chances: cars.map(({ finish }) => finish[3]) }))
  }

  /** Sort the cars in view into detail levels */
  update({ camera, sight }: { camera: PerspectiveCamera; sight: Sight }) {
    camera.updateMatrixWorld()
    this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    if (this.projection.equals(this.seenFrom)) return
    this.seenFrom.copy(this.projection)
    this.frustum.setFromProjectionMatrix(this.projection, camera.coordinateSystem)
    for (const fleet of this.fleets) {
      const levels = [fleet.near, fleet.middle, fleet.far, fleet.nearShadow, fleet.ringShadow]
      for (const level of levels) level.count = 0
      for (const car of fleet.cars) this.sortCar({ fleet, car, camera, sight })
      levels.forEach(applyCount)
    }
  }

  private sortCar({ fleet, car, camera, sight }: { fleet: Fleet; car: Car; camera: PerspectiveCamera; sight: Sight }) {
    const distance = car.position.distanceTo(camera.position)
    this.sphere.center.copy(car.position)
    const { x, y, z } = car.position
    if (this.frustum.intersectsSphere(this.sphere) && !sight.hidesCylinder({ x, z, radius: carReach, top: y + carReach })) addCar(distance < detailReach.near ? fleet.near : distance < detailReach.middle ? fleet.middle : fleet.far, car)
    // shadow maps are kept while the view turns, so their cars are chosen in every direction
    const across = Math.hypot(car.position.x - camera.position.x, car.position.z - camera.position.z)
    const [close, ring] = config.shadow.reaches
    if (across < close + shadowReach) addCar(fleet.nearShadow, car)
    else if (across < ring + shadowReach) addCar(fleet.ringShadow, car)
  }

  /** Vehicles of one body may come in several builds that share one texture */
  private addVehicles({ body, builds, cars, maps }: { body: VehicleBody; builds: VehicleBuild[]; cars: Car[]; maps: ReturnType<typeof createVehicleMaps> }) {
    const random = createRandom(71)
    const chosen = cars.map((car) => ({ car, build: pickBuild(builds, random()), isWhite: random() < whiteShare }))
    for (const { car, build, isWhite } of chosen) if (isWhite && !build.hasRearGlass) whiten(car)
    return builds.flatMap((build) => {
      const own = chosen.filter((item) => item.build === build).map(({ car }) => car)
      if (own.length === 0) return []
      const shared = VehicleModel.of({ body, build })
      const model = { near: shared.take('near'), middle: shared.take('middle'), far: shared.take('far'), ...createVehicleMaterials({ maps, shape: shared.shape, build }) }
      return [this.addFleet({ model, cars: own })]
    })
  }

  private addFleet({ model: { near, middle, far, close, distant }, cars }: { model: Model; cars: Car[] }): Fleet {
    const count = cars.length
    const areaShadow = this.addLevel({ geometry: far, material: distant, count, layer: layers.areaShadow })
    for (const car of cars) addCar(areaShadow, car)
    applyCount(areaShadow)
    return {
      cars,
      near: this.addLevel({ geometry: near, material: close, count, layer: layers.visible }),
      middle: this.addLevel({ geometry: middle, material: close, count, layer: layers.visible }),
      far: this.addLevel({ geometry: far, material: distant, count, layer: layers.visible }),
      nearShadow: this.addLevel({ geometry: middle, material: distant, count, layer: layers.nearShadow }),
      ringShadow: this.addLevel({ geometry: far, material: distant, count, layer: layers.ringShadow }),
    }
  }

  private addLevel({ geometry, material, count, layer }: { geometry: BufferGeometry; material: Material; count: number; layer: number }): Level {
    // levels share the mesh data but list their own cars
    const own = new BufferGeometry().setIndex(geometry.index)
    for (const name of ['position', 'normal', 'uv']) own.setAttribute(name, geometry.getAttribute(name))
    const paint = new InstancedBufferAttribute(new Float32Array(count * 3), 3)
    const finish = new InstancedBufferAttribute(new Float32Array(count * 4), 4)
    own.setAttribute('paint', paint)
    own.setAttribute('finish', finish)
    const mesh = new InstancedMesh(own, material, count)
    mesh.layers.set(layer)
    mesh.castShadow = layer !== layers.visible
    mesh.receiveShadow = layer === layers.visible
    mesh.frustumCulled = false
    mesh.visible = false
    this.add(mesh)
    return { mesh, paint, finish, count: 0 }
  }
}

function pickBuild(builds: VehicleBuild[], at: number) {
  let sum = 0
  const build = builds.find(({ share }) => (sum += share) > at)
  if (!build) throw new Error('The shares of the builds must add up to one')
  return build
}

function whiten(car: Car) {
  const { colour, metallic } = paints[0]
  car.paint.set(colour).multiplyScalar(0.94 + car.finish[3] * 0.1)
  car.finish[0] = metallic
}

/** One dark patch under every car, drawn together */
function createShade(placed: { body: number; car: Car }[]) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1]), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  const extents = placed.flatMap(({ body }) => [parkedVehicles[body].body.length / 2, parkedVehicles[body].body.width / 2])
  geometry.setAttribute('extent', new InstancedBufferAttribute(new Float32Array(extents), 2))
  const mesh = new InstancedMesh(geometry, createCarShadeMaterial(), placed.length)
  const scale = new Vector3()
  const matrix = new Matrix4()
  const { reach } = carShadeSize()
  mesh.name = carShades
  mesh.userData.reach = reach
  placed.forEach(({ car }, i) => {
    scale.set(extents[i * 2] + reach, 1, extents[i * 2 + 1] + reach)
    matrix.copy(car.matrix).scale(scale)
    matrix.elements[13] += shadeLift
    mesh.setMatrixAt(i, matrix)
  })
  mesh.frustumCulled = false
  return mesh
}

/** All four wheels touch the terrain, so cars lean with the slope of the street */
function placeCar({ area, entry: [x, z, angle, bodyIndex, paintIndex, grime, lift = 0], random }: { area: Area; entry: ParkedCarData['cars'][number]; random: () => number }): Car {
  const { front, rear } = parkedVehicles[bodyIndex].body.wheel
  const track = 1.55
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  const [ahead, behind, right, left] = [[front, 0], [rear, 0], [0, track / 2], [0, -track / 2]]
    .map(([along, across]) => groundHeight({ area, x: x + cos * along + sin * across, z: z - sin * along + cos * across }))
  const forward = new Vector3(cos, (ahead - behind) / (front - rear), -sin).normalize()
  const aside = new Vector3(sin, (right - left) / track, cos)
  const up = aside.clone().cross(forward).normalize()
  aside.copy(forward).cross(up)
  const middle = (ahead * -rear + behind * front) / (front - rear)
  const position = new Vector3(x, middle + lift, z)
  const { colour, metallic } = paints[paintIndex]
  const shade = 0.88 + random() * 0.24
  const dirt = grime ?? 0.25 + random() ** 2 * 0.75
  return { position, matrix: new Matrix4().makeBasis(forward, up, aside).setPosition(position), paint: new Color(colour).multiplyScalar(shade), finish: [metallic, dirt, angle, random()] }
}

function addCar(level: Level, { matrix, paint, finish }: Car) {
  const { mesh, count } = level
  mesh.setMatrixAt(count, matrix)
  level.paint.setXYZ(count, paint.r, paint.g, paint.b)
  level.finish.setXYZW(count, finish[0], finish[1], finish[2], finish[3])
  level.count++
}

function applyCount({ mesh, paint, finish, count }: Level) {
  mesh.count = count
  mesh.visible = count > 0
  if (count === 0) return
  for (const attribute of [mesh.instanceMatrix, paint, finish]) {
    attribute.clearUpdateRanges()
    attribute.addUpdateRange(0, count * attribute.itemSize)
    attribute.needsUpdate = true
  }
}
