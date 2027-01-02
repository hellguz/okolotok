import { BufferAttribute, Box3, Group, Mesh, MeshStandardNodeMaterial, PlaneGeometry, Vector3 } from 'three/webgpu'
import { Background } from '../background/background'
import { Sight } from '../culling/sight'
import { createTown } from '../culling/town'
import type { Environment } from '../environment/environment'
import { parkedVehicles } from '../geometry/parked-vehicles'
import { createMaterials } from '../materials/create-materials'
import { createTrackMap } from '../materials/create-track-map'
import { GlyphSet } from '../signs/glyph-set'
import { addTramSign } from '../trams/add-tram-sign'
import { createTatra } from '../trams/create-tatra'
import { createTramMaterials } from '../trams/create-tram-materials'
import { tramTypes } from '../trams/moves/tram-types'
import { Tram } from '../trams/tram'
import { Weather } from '../weather/weather'
import type { Area, StreetObjectKind } from '../world/area'
import { createParkedCars, type ParkedCarData } from '../world/create-parked-cars'
import { createStreetFurniture } from '../world/create-street-furniture'
import { paintParkedCars } from '../world/paint-parked-cars'
import { Traces } from '../world/traces'
import type { Place } from './build-place'
import { createBlankArrays } from './create-blank-arrays'
import { dropEmpty } from './drop-empty'
import type { LazyTextures } from './lazy-textures'
import type { View } from './preview-picture'

/** A car, tram or street object on its own; turn is the side it is seen from, in degrees from its front */
export type Item = { kind: 'car'; name: string; paint: number; turn: number; isFlat: boolean } | { kind: 'tram'; name: string; turn: number; isFlat: boolean; doors: number; bend: number; closer?: [number, number, number, number, number, number] } | { kind: 'object'; name: StreetObjectKind; design?: number; turn: number; isFlat: boolean }

const blankArea: Area = {
  halfX: 60, halfZ: 60, walk: { x: 60, z: 60 }, terrain: { step: 60, columns: 3, rows: 3, mean: 0, heights: Array.from({ length: 9 }, () => 0) },
  buildings: [], curbs: [], marks: [], arrows: [], medians: [], trees: [], lamps: [], signs: [], benches: [], passages: [], paintedYards: [], plainKerbs: [], tracks: [], sports: [],
  street: { rise: { x: 0, z: 0, step: 1, columns: 0, rows: 0, fine: [0, 0, 0, 0], heights: [] }, decks: [], masonry: [], columns: [], deckMarks: [], barriers: [], objects: [], details: [], ramps: [], pavilions: [], hedges: [], props: [], masts: [], cables: [], solids: [], screens: [], replaced: [] },
  beyond: { roads: [], blocks: [], trees: [] },
}
const fov = 24

/** The thing on plain ground, and the view that shows all of it */
export async function buildItem({ item, environment, textures }: { item: Item; environment: Environment; textures: LazyTextures }): Promise<{ place: Place; view: View }> {
  const cars = item.kind === 'car' ? await createCar(item) : undefined
  const own = item.kind === 'object' ? createObject({ item, environment, textures }) : undefined
  const thing = own ?? (item.kind === 'tram' ? await createTram({ item, environment }) : cars)
  if (!thing) throw new Error('There is nothing to show')
  const box = item.kind === 'car' ? boxOfCar(item.name) : item.kind === 'tram' ? boxOfTram(item.name) : new Box3().setFromObject(thing)
  const [size, middle] = [box.getSize(new Vector3()), box.getCenter(new Vector3())]
  const sight = new Sight({ town: createTown(blankArea), occluders: [], isOpen: true })
  const group = new Group()
  group.add(thing, createFloor())
  // a car looks along x, an object along z
  const front = item.kind === 'object' ? 180 : 90
  const from = ((front + item.turn) * Math.PI) / 180
  const reach = size.length() / 2
  const distance = (reach / Math.tan((fov / 2) * (Math.PI / 180))) * 0.85
  const pitch = item.isFlat ? 0 : -12
  const along = Math.cos((pitch * Math.PI) / 180) * distance
  const width = Math.max(Math.abs(Math.cos(from)) * size.x + Math.abs(Math.sin(from)) * size.z, size.y * 1.6) * 1.15
  const view: View = {
    circle: [0, 0, 20],
    place: [middle.x + Math.sin(from) * along, middle.y - Math.sin((pitch * Math.PI) / 180) * distance, middle.z - Math.cos(from) * along],
    isAboveGround: false, heading: front + item.turn + 180, pitch, fov,
    ...(item.isFlat && { flat: { width, height: width / 1.6, depth: distance * 2 + 20 } }),
    size: [0, 0],
  }
  if (item.kind === 'tram' && item.closer) {
    const [x, y, z, heading, tilt, angle] = item.closer
    Object.assign(view, { place: [x, y, z], heading, pitch: tilt, fov: angle })
  }
  return { view, place: { group, area: blankArea, update: ({ eye }) => cars?.update({ camera: eye, sight }) } }
}

/** name is modern, old or oldBlue, with Far for the version for further away and Night for lamps as by night */
async function createTram({ item: { name, doors, bend }, environment }: { item: Extract<Item, { kind: 'tram' }>; environment: Environment }) {
  const response = await fetch('data/glyphs.json')
  const glyphs = new GlyphSet(await response.json())
  const type = isOldTram(name) ? tramTypes.old : tramTypes.modern
  const model = name.startsWith('oldBlue') ? createTatra({ glyphs, livery: 'blue' }) : type.build(glyphs)
  // sets the snow of the environment
  new Weather(environment)
  const materials = createTramMaterials({ environment })
  const tram = new Tram(model, materials)
  addTramSign({ tram, geometry: type.buildSign({ glyphs, sign: { number: '27', destination: 'м. Дмитровская' } }), material: materials.painted })
  document.body.dataset.tram = `near ${model.near.triangles} far ${model.far.triangles}`
  tram.setNear(!name.includes('Far'))
  tram.openDoors(doors)
  if (name.includes('Night')) tram.state.lamps.set(2.2, 0.4, 0.8, 0.8)
  tram.state.signals.x = doors > 0 ? 0.6 : 0
  if (!isOldTram(name)) bendTram({ tram, bend })
  tram.group.updateMatrixWorld(true)
  tram.group.traverse((part) => { part.castShadow = true })
  return tram.group
}

/** A curve to the right, all three bogies of the modern tram on it */
function bendTram({ tram, bend }: { tram: Tram; bend: number }) {
  tram.find('front').rotation.y = -bend
  tram.find('rear').rotation.y = bend
  for (const [name, side] of [['bogie0', 1], ['bogie2', -1]] as const) {
    const [joint, reach] = [side * 2.38, 6.614]
    const bogie = tram.find(name)
    bogie.position.set(joint + side * Math.cos(bend) * reach, 0, Math.sin(bend) * reach)
    bogie.rotation.y = -side * bend * 1.36
  }
}

function isOldTram(name: string) {
  return name.startsWith('old')
}

function boxOfTram(name: string) {
  const half = isOldTram(name) ? 7 : 13.75
  return new Box3(new Vector3(-half, 0, -1.3), new Vector3(half, 5.8, 1.3))
}

async function createCar({ name, paint }: Extract<Item, { kind: 'car' }>) {
  const data: ParkedCarData = { cars: [[0, 0, 0, findBody(name), paint]] }
  const background = new Background()
  const pixels = await paintParkedCars({ background, data })
  background.finish()
  return createParkedCars({ area: blankArea, data, pixels })
}

function createObject({ item, environment, textures }: { item: Extract<Item, { kind: 'object' }>; environment: Environment; textures: LazyTextures }) {
  const area: Area = { ...blankArea, street: { ...blankArea.street, objects: [[item.name, 0, 0, 0, item.design]] } }
  const { arrays, mask } = createBlankArrays()
  const tracks = createTrackMap({ tracks: [{ kind: 'tram', points: [[5000, 5000], [5001, 5000], [5002, 5000]], onDeck: 0 }] })
  const traces = new Traces(area)
  const materials = createMaterials({ textures: textures.sets, arrays, surfaces: mask, kinds: mask, tracks, halfX: 60, halfZ: 60, traces, environment })
  const street = createStreetFurniture({ area, materials, environment })
  street.update(new Sight({ town: createTown(area), occluders: [], isOpen: true }))
  traces.finish()
  dropEmpty(street)
  if (street.children.length === 0) throw new Error(`There is no object ${item.name}`)
  return street
}

function findBody(name: string) {
  const index = parkedVehicles.findIndex((vehicle) => vehicle.name === name)
  if (index < 0) throw new Error(`There is no car ${name}, only ${parkedVehicles.map((vehicle) => vehicle.name).join(', ')}`)
  return index
}

function boxOfCar(name: string) {
  const { length, width, rows, roofCrown } = parkedVehicles[findBody(name)].body
  return new Box3(new Vector3(-length / 2, 0, -width / 2), new Vector3(length / 2, rows[rows.length - 1][0] + roofCrown, width / 2))
}

function createFloor() {
  const geometry = new PlaneGeometry(400, 400).rotateX(-Math.PI / 2)
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(12).fill(1), 3))
  const floor = new Mesh(geometry, new MeshStandardNodeMaterial({ color: '#77756f', roughness: 0.95 }))
  floor.receiveShadow = true
  return floor
}
