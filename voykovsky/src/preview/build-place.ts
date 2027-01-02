import { Group, Mesh, TextureLoader, type PerspectiveCamera, type WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import { Background } from '../background/background'
import { Sight } from '../culling/sight'
import { createTown } from '../culling/town'
import type { Environment } from '../environment/environment'
import { createLandMap } from '../materials/create-land-map'
import { createMaterials } from '../materials/create-materials'
import { createTrackMap } from '../materials/create-track-map'
import { loadGroundArrays } from '../materials/load-ground-arrays'
import { loadPavingPattern } from '../materials/load-paving-pattern'
import { GlyphSet } from '../signs/glyph-set'
import { StandingTrains } from '../trains/standing-trains'
import { createSigns } from '../signs/create-signs'
import type { GlyphData, SignData } from '../signs/sign-data'
import { CoverJobs } from '../weather/cover-jobs'
import { coverScene } from '../weather/cover-scene'
import { planForest } from '../trees/plan-forest'
import { planSnow } from '../weather/plan-snow'
import { setSoilMap } from '../weather/set-soil-map'
import { ShelterMap } from '../weather/shelter-map'
import { SnowCaps } from '../weather/snow-caps'
import { Weather } from '../weather/weather'
import { addDrains, type DrainData } from '../world/add-drains'
import { siteFiles } from '../storage/site-files'
import { findYardLamps } from '../world/find-yard-lamps'
import type { Area } from '../world/area'
import { createBuildings } from '../world/create-buildings'
import { createGround } from '../world/create-ground'
import { createParkedCars, type ParkedCarData } from '../world/create-parked-cars'
import { createStreetFurniture } from '../world/create-street-furniture'
import { paintParkedCars } from '../world/paint-parked-cars'
import { Traces } from '../world/traces'
import { cutArea } from './cut-area'
import { dropEmpty } from './drop-empty'
import { growTrees } from './grow-trees'
import { isNear, type Circle } from './is-near'
import type { LazyTextures } from './lazy-textures'

/** What the picture needs to know of a built place; nearby stands where the detail should be finest */
export interface Place { group: Group; area: Area; update: (options: { nearby: PerspectiveCamera; eye: PerspectiveCamera; isFlat: boolean }) => void }

type PlaceFiles = [Area, ParkedCarData, SignData, GlyphData, DrainData, Awaited<ReturnType<typeof loadGroundArrays>>, Awaited<ReturnType<typeof loadPavingPattern>>, ...Awaited<ReturnType<typeof loadMask>>[]]

/** Everything that stands in the circles, from the same data and builders as the app */
export async function buildPlace({ files, circles, hasTrees, hasCars, environment, textures, renderer }: { files: Promise<PlaceFiles>; circles: Circle[]; hasTrees: boolean; hasCars: boolean; environment: Environment; textures: LazyTextures; renderer: WebGPURenderer }): Promise<Place> {
  const [area, carData, signData, glyphs, drains, arrays, pattern, surfaces, kinds, soil] = await files
  setSoilMap({ environment, picture: soil, halfX: area.halfX, halfZ: area.halfZ })
  performance.mark('files')
  // painted beside the page while the rest is built
  const data = hasCars ? carData : { cars: [] }
  const background = new Background()
  const painting = paintParkedCars({ background, data, circles })
  area.lamps.push(...await findYardLamps({ area, file: await siteFiles.loadBlob('data/surfaces.png') }))
  addDrains({ area, drains })
  const built = cutArea({ area, circles })
  built.beyond = { roads: [], blocks: [], trees: [] }
  config.skyline.blocks = 0
  // the map of the tracks needs at least one, so without any it gets a short one far outside
  const tracks = createTrackMap({ tracks: built.tracks.length > 0 ? built.tracks : [{ kind: 'tram', points: [[5000, 5000], [5001, 5000], [5002, 5000]], onDeck: 0 }] })
  const traces = new Traces(area)
  const materials = createMaterials({ textures: textures.sets, arrays, pattern, surfaces, kinds, tracks, halfX: area.halfX, halfZ: area.halfZ, land: createLandMap(area.beyond.land), traces, environment })
  const buildings = createBuildings({ area: built, signs: signData.walls, fronts: signData.fronts, mansards: signData.mansards, materials, traces, environment })
  traces.finish()
  const ground = createGround({ area: built, materials })
  const street = createStreetFurniture({ area: built, materials, environment })
  const boards = signData.boards.filter(({ x, z }) => isNear({ circles, points: [[x, z]] }))
  const signs = createSigns({ area: built, data: { ...signData, boards }, glyphs, signWalls: buildings.signWalls, environment, lightPool: materials.lightPool })
  const pixels = await painting
  background.finish()
  const cars = createParkedCars({ area, data, pixels, circles })
  const trains = new StandingTrains({ area: built, glyphs: new GlyphSet(glyphs), environment })
  const distant = new Set([materials.backdrop, materials.farRoad, materials.backdropGround, materials.backdropCrown, materials.skyline])
  ground.traverse((object) => { if (object instanceof Mesh && distant.has(object.material)) object.visible = false })
  dropEmpty(ground, buildings, street, signs)
  coverScene({ roots: [ground, buildings, street, signs, cars], except: [materials.ground, materials.glass, materials.lightPool], environment })
  const weather = new Weather(environment)
  const snowCaps = new SnowCaps({ environment, area, weather, masks: { surfaces, kinds, halfX: area.halfX, halfZ: area.halfZ }, roots: [buildings, street, signs], planSnow: () => planSnow({ area, cars, trees: planForest(area) }) })
  const shelter = new ShelterMap({ renderer, environment, jobs: new CoverJobs({ background: new Background(), area, footprints: cars.footprints }), area, roots: [ground, buildings, street], footprints: cars.footprints, entrances: buildings.entrances })
  if (weather.needsShelter) shelter.prepare()
  const { litter, fluff, pollen } = environment.uniforms
  if (litter.value + fluff.value + pollen.value > 0) shelter.prepareTiles()
  await shelter.isReady
  const trees = hasTrees ? await growTrees({ area, circles, textures, environment }) : undefined
  const group = new Group()
  const sight = new Sight({ town: createTown(built), occluders: [], isOpen: true })
  group.add(ground, buildings, street, signs, cars, trains, snowCaps, ...(trees ? [trees.group] : []))
  return {
    group,
    area,
    update: ({ nearby, eye, isFlat }) => {
      sight.update(nearby)
      ground.update(sight)
      buildings.update(sight)
      street.update(sight)
      snowCaps.finish(nearby.position)
      signs.update(nearby)
      // a flat picture of a long wall shows the exact letters of all signs
      if (isFlat) for (const sign of signs.children) sign.visible = sign.visible || (sign instanceof Mesh && sign.material !== materials.lightPool)
      cars.update({ camera: eye, sight })
      trees?.update({ camera: eye, sight })
    },
  }
}

/** Can start before the graphics chip is ready */
export function loadPlaceFiles(): Promise<PlaceFiles> {
  const arrays = loadGroundArrays()
  return Promise.all([loadData('area'), loadData('parked-cars'), loadData('signs'), loadData('glyphs'), loadData('drains'), arrays, loadPavingPattern({ arrays }), loadMask('surfaces'), loadMask('surface-kinds'), loadMask('soil')])
}

async function loadData(name: string) {
  const response = await fetch(`./data/${name}.json`)
  if (!response.ok) throw new Error(`${name}.json is missing`)
  return response.json()
}

async function loadMask(name: string) {
  const mask = await new TextureLoader().loadAsync(`./data/${name}.png`)
  mask.flipY = false
  mask.anisotropy = 8
  return mask
}
