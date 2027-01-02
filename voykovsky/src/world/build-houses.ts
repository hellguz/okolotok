import parts from 'place-parts'
import { Color, Vector3 } from 'three/webgpu'
import { config } from '../config'
import { createTownShape, type TownShape } from '../culling/town-shape'
import { createRandom } from '../geometry/create-random'
import { Face } from '../geometry/face'
import { MeshBuilder } from '../geometry/mesh-builder'
import { surfaceNames } from '../materials/place-surfaces'
import { local } from '../place/local'
import { placeSignLabels } from '../materials/place-sign-labels'
import { addBands, type BandGap } from './add-bands'
import { addCinemaFront } from './add-cinema-front'
import { addFacade, type Layer, type Layers } from './add-facade'
import type { Entrance } from './facade-job'
import { createSignWall } from '../signs/create-sign-wall'
import type { WallSign } from '../signs/sign-data'
import type { SignWall } from './sign-wall'
import { addMansard } from './add-mansard'
import { addPassage } from './add-passage'
import { addServiceOpenings } from './add-service-openings'
import { addShedOpenings } from './add-shed-openings'
import { addTramPavilion } from './add-tram-pavilion'
import { addTurret } from './add-turret'
import { planHouseShadows, type HouseShadowPlan } from './plan-house-shadows'
import { shadowless } from './shadowless-layers'
import { addMeasuredWall } from './details/add-measured-wall'
import { addVillageHouse } from './village/add-village-house'
import type { Area, Building, Passage, Point2, WallSpot } from './area'
import type { FacadeJob } from './facade-job'
import { addFootDirt } from './add-foot-dirt'
import { facadeStyles } from './facade-styles'
import { findHouseNumber } from './find-house-number'
import { groundHeight } from './ground-height'
import { addLandmark } from './landmark/add-landmark'
import type { Mansard, MeasuredFront } from './measured-front'
import { addTownHouse } from './town/add-town-house'
import { Traces, type TraceList } from './traces'
import { addWallDirt } from './weathering/add-wall-dirt'
import { pickUpkeep } from './weathering/pick-upkeep'

const layerNames = ['plaster', 'paintedPlaster', 'grooved', 'tile', 'largeTile', 'stone', 'plinth', 'paintedPlinth', 'panel', 'brick', 'ceramic', 'paintedCeramic', 'facing', 'roughPlaster', 'granite', 'plasterTile', 'mixedCeramic', 'mosaic', 'cassette', 'roof', 'roofMetal', 'glass', 'frame', 'metal', 'sign', 'entranceLamp', 'lightPool', ...surfaceNames] satisfies Layer[]
const concrete = new Color('#b3b0a8')
const pipeColour = new Color('#8f918f')
const railColours = ['#c9c6bd', '#94a0a4', '#9b836b', '#87917f', '#bdb7a5'].map((c) => new Color(c))
/** Window frames and metal parts lose their fine parts far away */
const fineLayers = new Set<Layer>(['frame', 'metal'])
/** Address plates */
const plateColour = '#1c3f86'
/** Dirt on walls by kind of house, unless a photo shows another one */
const soiling = { stalinist: 1, brick: 0.9, panel: 1, public: 0.5, small: 0.8 }
/** Houses with parts of their own */
const { tramPavilion, cinema, shed } = parts.houses ?? {}

/** What buildHouses needs; all of it is plain data, so that it reaches a worker */
export interface HousesInput { area: Area; signs: WallSign[]; fronts: MeasuredFront[]; mansards: Mansard[] }

/** The houses as numbers, ready for createBuildings: one sorted shape per material, their shadows, and what the facades tell the rest of the place. After the way from a worker the colours, points and faces in entrances and signWalls have lost their kind, see createBuildings */
export interface HouseShapes {
  layers: { name: Layer; shape: TownShape }[]
  /** Only with config.houseShadows.isClosed */
  shadows: HouseShadowPlan | undefined
  entrances: Entrance[]
  signWalls: [string, SignWall][]
  traces: TraceList
  /** What the shared picture of the signs shows, for createSignMaterial */
  labels: { labels: string[]; letters: string[]; fixed: [string, string][] }
}

/** Facades with real window recesses, balconies, cornices and roofs, merged per material. Needs neither the page nor the graphics chip, so it runs in a worker (background/shape-tasks.ts) */
export function buildHouses(input: HousesInput): HouseShapes {
  const { area } = input
  const plan = planHouses(input)
  const { layers, entrances, signWalls, traces } = raiseHouses({ input, plan })
  const shapes = layerNames.flatMap((name) => (layers[name].isEmpty ? [] : [{ name, shape: createTownShape({ builder: layers[name], hasFar: fineLayers.has(name), hasRemote: Number.isFinite(config.buildings.remoteDistance) }) }]))
  const solid = shapes.filter(({ name }) => !shadowless.has(name)).map(({ shape }) => ({ positions: shape.lists.position.array, index: shape.hasFar ? shape.index.subarray(shape.nearCount, shape.nearCount + shape.farCount) : shape.index.subarray(0, shape.nearCount) }))
  return { layers: shapes, shadows: config.houseShadows.isClosed ? planHouseShadows({ area, parts: solid }) : undefined, entrances, signWalls: [...signWalls], traces: traces.list(), labels: plan.labels }
}

/** The named layers of a few houses alone, by their places in area.buildings and area.landmarks: the same corners that buildHouses gives them, as every house has random numbers of its own */
export function buildSomeHouses({ input, plan, only, names }: { input: HousesInput; plan: HousePlan; only: HouseChoice; names: string[] }) {
  const { layers } = raiseHouses({ input, plan, only })
  return layerNames.flatMap((name) => (layers[name].isEmpty || !names.includes(name) ? [] : [{ name, shape: createTownShape({ builder: layers[name], hasFar: fineLayers.has(name) }) }]))
}

/** What all houses share: the words on the picture of the signs, and which part of its house each building is */
export interface HousePlan { labels: HouseShapes['labels']; places: Map<string, number[]>; mapped: Set<number>; parts: number[] }

/** Places of houses in area.buildings and of landmarks in area.landmarks */
export interface HouseChoice { buildings: number[]; landmarks: number[] }

/** Works out once what buildSomeHouses needs every time */
export function planHouses({ area }: HousesInput): HousePlan {
  const designs = area.buildings.flatMap(({ sides }) => sides)
  const items = area.buildings.flatMap(({ details }) => details ?? []).flatMap((wall) => wall.items)
  const fixed = new Map([
    ...area.buildings.flatMap(({ village }): [string, string][] => village?.plate ? [[village.plate, plateColour]] : []),
    ...items.flatMap((item): [string, string][] => item.kind === 'hangingSign' || item.kind === 'board' ? [[item.text, item.colour]] : item.kind === 'archedAwning' && item.text ? [[item.text, 'none']] : []),
    ...designs.flatMap(({ signStrip }) => (signStrip?.texts ?? []).map((text): [string, string] => [text, 'none'])),
    ...designs.flatMap(({ shops }) => (shops?.names ?? []).map((text): [string, string] => [text, shops?.sign ?? plateColour])),
    ...area.buildings.filter(({ town }) => town).flatMap(({ shops }) => shops.map(({ name }): [string, string] => [name, 'none'])),
    ...area.buildings.filter(({ name, levels, landmark }) => name && levels > 2 && !landmark && local.houseNumbers !== 'finnish').map(({ name }): [string, string] => [name, plateColour]),
  ])
  const labels = [...area.buildings.flatMap(({ shops }) => shops.map(({ name }) => name)), ...designs.map(({ letters }) => letters?.text ?? ''), ...fixed.keys()].filter(Boolean)
  const pieces = (area.landmarks ?? []).flatMap(({ fronts }) => fronts.flatMap(({ pieces }) => pieces))
  const numbers = local.houseNumbers === 'russian' ? [] : area.buildings.filter(({ town }) => town || local.houseNumbers === 'finnish').flatMap(({ name }) => findHouseNumber(name) ?? [])
  const letters = [...items, ...pieces].flatMap((item) => item.kind === 'letters' || item.kind === 'disc' ? [item.text] : []).concat(numbers)
  const { places } = placeSignLabels({ labels, letters })
  const mapped = new Set(area.buildings.filter(({ doors }) => doors.length).map(({ id }) => id))
  const counts = new Map<number, number>()
  const parts = area.buildings.map(({ id }) => {
    const part = (counts.get(id) ?? 0) + 1
    counts.set(id, part)
    return part
  })
  return { labels: { labels, letters, fixed: [...fixed] }, places, mapped, parts }
}

/** Builds all houses, or only some, into one builder per material */
function raiseHouses({ input: { area, signs, fronts, mansards }, plan: { places, mapped, parts }, only }: { input: HousesInput; plan: HousePlan; only?: HouseChoice }) {
  const entrances: Entrance[] = []
  const signWalls = new Map<string, SignWall>()
  const traces = new Traces({ halfX: area.halfX, halfZ: area.halfZ, isListed: true })
  const layers = createLayers()
  for (const index of only?.buildings ?? area.buildings.keys()) {
    const building = area.buildings[index]
    const part = parts[index]
    const own = signs.filter((sign) => sign.isPlaced && sign.building === String(building.id) && sign.part === part)
    if (area.street.replaced.includes(index) || building.landmark) continue
    addBuilding({ area, layers, building, index, entrances, signs: own.length ? new Map() : places, labels: places, traces, shopSigns: own, signWalls, fronts: fronts.filter((front) => front.building === String(building.id) && front.part === part), hasMansard: mansards.some((mansard) => mansard.building === String(building.id) && mansard.part === part), hasDoors: mapped.has(building.id) })
    const { points } = building.rings[0]
    for (const { colour, low, high, out, back } of mansards.filter((mansard) => mansard.building === String(building.id) && mansard.part === part)) addMansard({ layers, points, low: building.groundTop + low, high: building.groundTop + high, out, back, colour: new Color(colour) })
  }
  const landmarks = area.landmarks ?? []
  for (const landmark of only ? only.landmarks.map((index) => landmarks[index]) : landmarks) addLandmark({ landmark, layers, signs: places, entrances, traces })
  return { layers, entrances, signWalls, traces }
}

/** The paint of window frames (materials/create-window-frame-material.ts) has no picture and all their faces are level, so their builder is a faceted one: corners without normals and picture places, 8 for a box, which is 30 instead of 119 MB in Voykovsky */
function createLayers(): Layers {
  return { plaster: new MeshBuilder(), paintedPlaster: new MeshBuilder(), grooved: new MeshBuilder(), tile: new MeshBuilder(), largeTile: new MeshBuilder(), stone: new MeshBuilder(), plinth: new MeshBuilder(), paintedPlinth: new MeshBuilder(), panel: new MeshBuilder(), brick: new MeshBuilder(), ceramic: new MeshBuilder(), paintedCeramic: new MeshBuilder(), facing: new MeshBuilder(), roughPlaster: new MeshBuilder(), granite: new MeshBuilder(), plasterTile: new MeshBuilder(), mixedCeramic: new MeshBuilder(), mosaic: new MeshBuilder(), cassette: new MeshBuilder(), roof: new MeshBuilder(), roofMetal: new MeshBuilder(), glass: new MeshBuilder(), frame: new MeshBuilder({ isFaceted: true }), metal: new MeshBuilder(), sign: new MeshBuilder(), entranceLamp: new MeshBuilder(), lightPool: new MeshBuilder(), plainTile: new MeshBuilder(), clayTile: new MeshBuilder(), slate: new MeshBuilder(), limePlaster: new MeshBuilder(), sandstone: new MeshBuilder(), smoothStone: new MeshBuilder(), travertine: new MeshBuilder(), timber: new MeshBuilder(), profiledSheet: new MeshBuilder(), waveSheet: new MeshBuilder(), boards: new MeshBuilder(), siding: new MeshBuilder(), whiteBrick: new MeshBuilder(), evenBrick: new MeshBuilder(), fineBrick: new MeshBuilder(), paintedBrick: new MeshBuilder(), redBrick: new MeshBuilder(), wornConcrete: new MeshBuilder(), roadAsphalt: new MeshBuilder(), graniteSlabs: new MeshBuilder() }
}

function addBuilding({ area, layers, building, index, entrances, signs, labels, traces, shopSigns, signWalls, fronts, hasMansard, hasDoors }: { area: Area; layers: Layers; building: Building; index: number; entrances: Entrance[]; signs: Map<string, number[]>; labels: Map<string, number[]>; traces: Traces; shopSigns: WallSign[]; signWalls: Map<string, SignWall>; fronts: MeasuredFront[]; hasMansard: boolean; hasDoors: boolean }) {
  if (building.id === tramPavilion) return addTramPavilion({ area, layers, building })
  if (building.village) return addVillageHouse({ layers, building, village: building.village, labels })
  if (building.town) return addTownHouse({ area, layers, building, town: building.town, entrances, signs: labels, traces, shopSigns, signWalls })
  const style = { ...facadeStyles[building.style], ...building.design.proportions }
  const random = createRandom(building.id + building.rings[0].points.length)
  const wall = new Color(building.wall)
  const accent = pickAccent(building)
  const parapet = pickParapet({ building, accent })
  const longest = Math.max(...building.rings[0].points.map((a, i, points) => Math.hypot(points[(i + 1) % points.length][0] - a[0], points[(i + 1) % points.length][1] - a[1])))
  const bottom = building.groundTop + style.plinth
  const top = Math.max(building.groundTop + building.height, bottom + 2.2)
  const passages = area.passages.filter((passage) => passage.building === index)
  for (const passage of passages) addPassage({ area, builder: layers.plaster, passage, wall: accent })
  building.rings.forEach((ring, ringIndex) => {
    ring.points.forEach((a, edge) => {
      const b = ring.points[(edge + 1) % ring.points.length]
      const face = new Face({ from: new Vector3(b[0], 0, b[1]), to: new Vector3(a[0], 0, a[1]) })
      const isStreet = ring.street[edge] === 1
      const signWall = shopSigns.length ? createSignWall({ face, bottom, building, floor: style.floor, top, signs: shopSigns.filter((sign) => ringIndex === 0 && sign.edge === edge) }) : undefined
      if (signWall && ringIndex === 0) signWalls.set(`${building.id},${shopSigns[0].part},${edge}`, signWall)
      if (building.id === cinema?.id && edge === cinema.frontEdge) return addCinemaFront({ area, layers, face, top, signWall })
      // blocks of one tall storey are pump and vent houses
      if (building.style === 'small' && building.levels === 1 && building.height > 6 && building.hipped) addServiceOpenings({ area, layers, face, top })
      if (building.id === shed?.id) addShedOpenings({ area, layers, face, top, wall, entrance: edge === shed.gateEdge ? 'gate' : edge === shed.doorEdge ? 'door' : 'none' })
      const doors = onEdge({ spots: building.doors, ringIndex, edge }).map(({ at }) => face.length - at)
      const shops = onEdge({ spots: building.shops, ringIndex, edge }).map(({ at, name }) => ({ u: face.length - at, name }))
      const isCinemaSide = building.id === cinema?.id && edge === cinema.sideEdge
      const isPlain = isCinemaSide || building.id === shed?.id
      const side = isPlain ? undefined : building.sides[ring.side?.[edge] ?? -1]
      const openings = findOpenings({ area, passages, ringIndex, edge, face })
      const measured = building.details?.filter((wall) => wall.ring === ringIndex && wall.edge === edge) ?? []
      const job: FacadeJob = { area, layers, building: isCinemaSide ? { ...building, wall: cinema.sideWall } : building, isPlain, side, parapet: side?.balcony && side.balcony !== 'none' ? new Color(side.balcony) : parapet, party: ring.party[edge], style: building.id === shed?.id ? { ...style, wall: 'brick' } : style, face, openings, doors: hasDoors ? doors : side?.isPlain || side?.portals ? [] : guessDoors({ building, face, isStreet, bay: style.bay }), entrances, traces, soiling: building.design.soiling ?? soiling[building.style] * pickUpkeep(building.id), shops, signs, signWall, front: ringIndex === 0 ? fronts.find((front) => front.edge === edge) : undefined, random, accent, isStreet, isEnd: face.length < longest * 0.5, bottom, top }
      addFootDirt(job)
      addWallDirt(job)
      if (measured.length) addMeasuredWall({ job: { ...job, signs: labels }, pieces: measured })
      else addFacade(job)
    })
    // a mansard covers the edge of the roof
    if (!hasMansard) addBands({ layers, building, ring, gaps: [...findBandGaps({ passages, ringIndex, ground: building.groundTop }), ...findOwnBands({ building, ringIndex })], bottom, top, wall, accent })
  })
  for (const turret of building.design.turrets ?? []) addTurret({ layers, turret, y: top + 0.3 })
  addRoof({ layers, building, top: top + (building.levels > 2 ? 0.33 : building.hipped || building.design.cornice?.isEaves ? 0.13 : 0.3), random })
}

/** Holes that ways through the building leave in one wall */
function findOpenings({ area, passages, ringIndex, edge, face }: { area: Area; passages: Passage[]; ringIndex: number; edge: number; face: Face }) {
  return passages.flatMap(({ height, arched, ends }) =>
    ends.filter((end) => end.ring === ringIndex && end.edge === edge).map(({ at }) => {
      const [u0, u1] = [face.length - at[1], face.length - at[0]]
      const [low, high] = [face.point(u0, 0, 0), face.point(u1, 0, 0)]
      return { u0, u1, arched, top: height + Math.max(groundHeight({ area, x: low.x, z: low.z }), groundHeight({ area, x: high.x, z: high.z })) }
    }),
  )
}

/** String courses stop where a way leads through the building */
function findBandGaps({ passages, ringIndex, ground }: { passages: Passage[]; ringIndex: number; ground: number }) {
  return passages.flatMap(({ height, ends }) => ends.filter(({ ring }) => ring === ringIndex).map(({ edge, at: [from, to] }) => ({ edge, from: from - 0.28, to: to + 0.28, top: ground + height })))
}

/** Measured walls with cornices and belts of their own keep those of the building off */
function findOwnBands({ building: { details = [], rings }, ringIndex }: { building: Building; ringIndex: number }) {
  const { points } = rings[ringIndex]
  return details.filter(({ ring, ownBands }) => ring === ringIndex && ownBands).map(({ edge, span: [from, to] }): BandGap => {
    const [a, b] = [points[edge], points[(edge + 1) % points.length]]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    return { edge, from: length - to, to: length - from, top: Infinity }
  })
}

/** Residents paint parapets differently from house to house, but one house has one colour */
function pickParapet({ building: { id, look }, accent }: { building: Building; accent: Color }) {
  if (look?.balcony) return new Color(look.balcony)
  return look?.balconies === 'bands' ? accent : railColours[id % railColours.length]
}

/** A dark second colour in OSM belongs to the base; mouldings and balconies are light in every photo */
function pickAccent({ wall, trim }: Building) {
  const accent = new Color(trim)
  return accent.getHSL({ h: 0, s: 0, l: 0 }).l > 0.3 ? accent : new Color(wall).lerp(new Color('#e8e3d6'), 0.6)
}

function onEdge<T extends WallSpot>({ spots, ringIndex, edge }: { spots: T[]; ringIndex: number; edge: number }) {
  return spots.filter((spot) => spot.ring === ringIndex && spot.edge === edge)
}

/** Buildings without mapped entrances get one per stairwell on the yard side */
function guessDoors({ building, face, isStreet, bay }: { building: Building; face: Face; isStreet: boolean; bay: number }) {
  if (building.levels < 3 || isStreet) return []
  const count = Math.floor(face.length / bay)
  if (count < 4) return []
  return Array.from({ length: Math.floor((count + 3) / 7) }, (_, i) => ((3.5 + i * 7) * face.length) / count)
}

function addRoof({ layers, building, top, random }: { layers: Layers; building: Building; top: number; random: () => number }) {
  const colour = new Color(building.roofColour)
  const { roof, roofSkin } = building
  const builder = roofSkin ? layers[roofSkin] : building.hipped ? layers.roofMetal : layers.roof
  const right = new Vector3(1, 0, 0)
  const out = new Vector3(0, 0, 1)
  for (let i = 0; i < roof.length; i += 9) {
    const [a, b, c] = [0, 3, 6].map((k) => new Vector3(roof[i + k], top + roof[i + k + 1], roof[i + k + 2]))
    const down = layDownSlope([a, c, b])
    // tiles have a top and a bottom, so their pictures go up the slope
    builder.triangle(a, c, b, colour, roofSkin ? down.map((value) => -value) : down)
    // vent stacks on larger blocks
    if (building.levels < 4 || random() > 0.4) continue
    const middle = a.add(b).add(c).divideScalar(3)
    if (!isDeepInside(building.rings[0].points, middle, 2.5)) continue
    layers.brick.box({ origin: middle, right, out, min: [-0.5, -1, -0.35], max: [0.5, 1.5, 0.35], colour: concrete })
    layers.metal.box({ origin: middle, right, out, min: [-0.6, 1.7, -0.45], max: [0.6, 1.76, 0.45], colour: pipeColour })
  }
}

/** u and v in metres with v running down the slope, so that seams do too */
function layDownSlope([a, b, c]: Vector3[]) {
  const { x, z } = new Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize()
  const lean = Math.hypot(x, z)
  if (lean < 0.02) return [a, b, c].flatMap((p) => [p.x, p.z])
  const steep = 1 / Math.sqrt(Math.max(1 - lean * lean, 0.01))
  return [a, b, c].flatMap((p) => [(p.x * z - p.z * x) / lean, ((p.x * x + p.z * z) / lean) * steep])
}

function isDeepInside(points: Point2[], p: Vector3, distance: number) {
  return points.every((a, i) => {
    const b = points[(i + 1) % points.length]
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]]
    const t = Math.min(Math.max(((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz), 0), 1)
    return Math.hypot(p.x - a[0] - dx * t, p.z - a[1] - dz * t) > distance
  })
}
