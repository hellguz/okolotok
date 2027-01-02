import { AgXToneMapping, GPUTimer, Group, Mesh, MeshStandardNodeMaterial, PerspectiveCamera, PlaneGeometry, Scene, Sprite, type Texture, Timer, Vector3, WebGPURenderer } from 'three/webgpu'
import { SkyMesh } from 'three/addons/objects/SkyMesh.js'
import { applyDetail } from './apply-detail'
import { applyLaptopSettings } from './apply-laptop-settings'
import { applyPhoneSettings } from './apply-phone-settings'
import { CarefulLoader } from './careful-loader'
import { Background } from './background/background'
import { buildShapes } from './background/build-shapes'
import type { Tasks } from './background/tasks'
import { config } from './config'
import { keepStill } from './culling/keep-still'
import { Sight } from './culling/sight'
import { createTown } from './culling/town'
import { Environment } from './environment/environment'
import { findStartSettings } from './environment/find-start-settings'
import { SceneLayers } from './layers/scene-layers'
import { createLandMap } from './materials/create-land-map'
import { createMaterials } from './materials/create-materials'
import { createTrackMap } from './materials/create-track-map'
import { findDeckRoad } from './materials/find-deck-road'
import { loadGroundArrays } from './materials/load-ground-arrays'
import { loadPavingPattern } from './materials/load-paving-pattern'
import { loadTextures } from './materials/load-textures'
import { textureScale } from './materials/texture-scale'
import { noticeKilledPage } from './notice-killed-page'
import { describeDetail, lowerDetail, readDetail, retryLowered, wasLowered } from './pick-detail'
import { pickLevel } from './pick-level'
import { readSharpness } from './pick-sharpness'
import { readSmoothing } from './pick-smoothing'
import { createPartChanges } from './live/create-part-changes'
import { findLevel } from './live/find-level'
import { firstStep, LateSteps } from './late-steps'
import { LiveDetail } from './live/live-detail'
import { remakeForest } from './live/remake-forest'
import { remakePicture } from './live/remake-picture'
import { followWind } from './litter/blown-way'
import { FallenLeaves } from './litter/fallen-leaves'
import { FluffInAir } from './litter/fluff-in-air'
import { FlyingLeaves } from './litter/flying-leaves'
import { describeBrowser } from './measure/describe-browser'
import { describeDevice } from './measure/describe-device'
import { SpeedTest } from './measure/speed-test'
import { hasStartPlace } from './player/has-start-place'
import { Walker } from './player/walker'
import { cutArea } from './preview/cut-area'
import { dropEmpty } from './preview/drop-empty'
import { isNear, type Circle } from './preview/is-near'
import { AdaptivePicture } from './rendering/adaptive-picture'
import { describeLamps } from './rendering/build-lamps'
import { drawRanges } from './rendering/draw-ranges'
import { readPackedLists } from './rendering/read-packed-lists'
import { FrameQueue } from './rendering/frame-queue'
import { joinSubmits } from './rendering/join-submits'
import { Lighting } from './rendering/lighting'
import { measureRoads } from './rendering/measure-roads'
import { QuietRefresh } from './rendering/quiet-refresh'
import { ScaledPipeline } from './rendering/scaled-pipeline'
import { reportProblem } from './report-problem'
import { StartProgress } from './start-progress'
import { StartReport } from './start-report'
import { createSigns } from './signs/create-signs'
import type { GlyphData, SignData } from './signs/sign-data'
import { warmUp } from './warm-up'
import { Forest } from './trees/forest'
import { findFoliage } from './trees/find-foliage'
import { findTreeOptions } from './trees/find-tree-options'
import { LeafPictures } from './trees/leaf-pictures'
import { needsBareTree } from './trees/needs-bare-tree'
import { needsLeafyTree } from './trees/needs-leafy-tree'
import { planForest } from './trees/plan-forest'
import { treeSpecies } from './trees/tree-species'
import { GlyphSet } from './signs/glyph-set'
import { Movers } from './movers/movers'
import { readMoverShadows } from './pick-mover-shadows'
import { keepTramKinds, readTramKinds } from './pick-tram-kinds'
import { StandingTrains } from './trains/standing-trains'
import { isSlippery } from './trams/moves/is-slippery'
import { TramSolids } from './trams/moves/tram-solids'
import { TramTraffic } from './trams/moves/tram-traffic'
import { tramTypes } from './trams/moves/tram-types'
import { createTramsSection } from './ui/panel/create-trams-section'
import { SceneViews } from './view-modes/scene-views'
import { ViewTools } from './view-modes/view-tools'
import { CoverJobs } from './weather/cover-jobs'
import { coverScene } from './weather/cover-scene'
import { Falling } from './weather/falling'
import { findAutomaticSettings } from './weather/find-automatic-settings'
import { findUsualWeather } from './weather/find-usual-weather'
import { findWeather } from './weather/find-weather'
import { planSnow } from './weather/plan-snow'
import { setSoilMap } from './weather/set-soil-map'
import { ShelterMap } from './weather/shelter-map'
import { SnowCaps } from './weather/snow-caps'
import { Weather } from './weather/weather'
import { nextFrame } from './next-frame'
import { loadMap } from './storage/load-map'
import { loadPackedMask } from './storage/load-packed-mask'
import { loadPicture } from './storage/load-picture'
import { siteFiles } from './storage/site-files'
import { createTouchControls } from './ui/create-touch-controls'
import { showFreezeNote } from './ui/show-freeze-note'
import { createSettingsPanel } from './ui/create-settings-panel'
import { createSpeedTestSection } from './ui/panel/create-speed-test-section'
import place from 'place-data'
import { checkArea } from './place/check-area'
import type { Area } from './world/area'
import { addDrains, type DrainData } from './world/add-drains'
import { findYardLamps } from './world/find-yard-lamps'
import { createBuildings } from './world/create-buildings'
import { loadHousePages } from './world/house-pages'
import { Grass } from './world/grass'
import { findCarCorners } from './world/find-car-corners'
import { floorHeight } from './world/floor-height'
import { createGround } from './world/create-ground'
import { createHeightTexture } from './world/create-height-texture'
import { chooseLocalCars } from './world/choose-local-cars'
import { createParkedCars, type ParkedCarData } from './world/create-parked-cars'
import { loadPoets } from './monuments/load-poets'
import { createStreetFurniture } from './world/create-street-furniture'
import { listLayers } from './world/list-layers'
import { packLaterPictures } from './textures/pack-later-pictures'
import { findBlocks } from './textures/find-blocks'
import { tellPacking } from './textures/packing'
import { paintParkedCars } from './world/paint-parked-cars'
import { Traces } from './world/traces'
import type { PondView } from './world/water/pond-camera'
import { Ponds } from './world/water/ponds'
import { readLampShadows } from './pick-lamp-shadows'
import { type ChosenPeople, keepPeople, readPeople } from './pick-people'
import type { PeopleLayer } from './crowd/people-layer'
import { type ChosenTraffic, keepTraffic, readTraffic } from './pick-traffic'
import { drivenBodies } from './traffic/car-bodies'
import type { StreetCars } from './traffic/street-cars'
import { writeCarSolids } from './traffic/write-car-solids'
import type { SolidBox } from './player/find-way-off'
import { createTrafficSection } from './ui/panel/create-traffic-section'
import { Prints } from './prints/prints'
import { createPeopleSection } from './ui/panel/create-people-section'
import { warmUpLate } from './warm-up-late'

performance.mark('code')
const hint = document.querySelector<HTMLElement>('#hint')
const stats = document.querySelector('#stats')
if (!hint || !stats) throw new Error('The page is missing its hint or stats element')

const params = new URLSearchParams(location.search)
const isPhone = params.has('phone') || (matchMedia('(pointer: coarse)').matches && !params.has('capture'))
if (isPhone) applyPhoneSettings(hint)
document.body.classList.toggle('phone', isPhone)
/** Pictures and measurements leave no marks behind */
const startReport = params.has('capture') ? undefined : new StartReport({ isShown: isPhone })
const progress = new StartProgress({ hint, report: startReport })
/** Whether the phone closed this page last time */
let wasKilled = false
// phones close a page that needs too much memory without a word, so the next start is a light one
if (isPhone && !params.has('capture')) {
  wasKilled = noticeKilledPage()
  retryLowered()
  if (wasKilled) lowerDetail()
}
const chosenDetail = readDetail({ isKept: !params.has('capture') })
applyDetail({ level: isPhone ? 'phone' : 'strong', chosen: chosenDetail })
const loader = new CarefulLoader({ isCareful: isPhone, hint, tell: (name) => progress.write({ step: name.endsWith('sky') ? 'sky and light' : 'materials', detail: name }) })
settleDetail()
/** In which step the last start was broken off, by the device or by its graphics chip */
const brokenOff = loader.takeStop() ?? startReport?.stopped
if (brokenOff && isPhone) tellBrokenOff(brokenOff)

if (!navigator.gpu) {
  hint.textContent = 'This experiment needs WebGPU. Please use a current Chrome or Edge, or Safari on iOS 26.'
  throw new Error('WebGPU is not available')
}

// it takes seconds to answer, and nothing before the light waits for it
const adapterLoading = navigator.gpu.requestAdapter({ powerPreference: 'high-performance' })
// the renderer asks its device for everything the adapter offers
void adapterLoading.then((adapter) => tellPacking(findBlocks((feature) => adapter?.features.has(feature) ?? false)))
document.body.classList.toggle('capture', params.has('capture'))

// pictures and measurements must not change with the speed of the moment
const isFixed = params.has('capture') && !params.has('adaptive')
if (!params.has('capture')) Object.assign(config.people, readPeople())
if (!params.has('capture')) Object.assign(config.traffic, readTraffic())
/** What the settings panel keeps; pictures of scripts have the scale of the config and its kind of anti-aliasing */
const sharpness = params.has('capture') ? undefined : readSharpness()
if (!params.has('capture')) config.picture.smoothing = readSmoothing() ?? config.picture.smoothing
if (!params.has('capture')) config.lampShadows.step = readLampShadows() ?? config.lampShadows.step
if (!params.has('capture')) config.movers.shadows = readMoverShadows() ?? config.movers.shadows
if (!params.has('capture')) config.trams.kinds = readTramKinds() ?? config.trams.kinds
// scripts start with an empty browser each time, so only visitors gain from keeping results
config.start.keeps = !params.has('capture') && !params.has('preview')
applyMeasuredSettings()
/** What a strong computer draws of the width, for a level that changes while the page runs */
const usualScale = config.picture.scale
/** Only these places are built, for previews (scripts/preview.mjs) */
const circles: Circle[] | undefined = params.has('preview') ? JSON.parse(params.get('preview') ?? '') : undefined
// what needs no graphics chip begins before that is ready
let endStart = () => {}
const whenStarted = new Promise<void>((resolve) => { endStart = resolve })
// all trees are given out at once, as the page is often too busy to give out the next one
const background = new Background({ most: 5, ahead: 16, whenKept: whenStarted })
/** For all else, which would wait for the trees otherwise */
const helpers = new Background({ most: 3, ahead: 4, whenKept: whenStarted })
const leafPictures = new LeafPictures(background)
const areaLoading = loadArea()
const cloudNoise = helpers.run('cloudNoise', undefined)
const clearSkies = helpers.run('clearSkies', undefined)
const carsLoading = loadCars()
// vehicles take the longest by far, and whatever waited behind them on a helper came late
const painters = new Background({ most: 2, ahead: 1, whenKept: whenStarted })
const carPixels = carsLoading.then((data) => paintParkedCars({ background: painters, data, circles, driving: place.traffic.cars && !circles ? drivenBodies : [] }))
void carPixels.then(() => {
  performance.mark('cars painted')
  painters.finish()
})
const poetsLoading = areaLoading.then(loadPoets)
const forestLoading = areaLoading.then(growForest)
const occludersLoading = areaLoading.then((area) => helpers.run('occluders', cutArea({ area, circles })))
const arraysLoading = loadGroundArrays()
const surfacesFile = siteFiles.loadBlob('data/surfaces.png')
const yardLampsLoading = Promise.all([areaLoading, surfacesFile]).then(([area, file]) => findYardLamps({ area, file }))
const signsLoading = loadSigns()
const drainsLoading = loadDrains()
// houses, ground and street parts are built beside the page from the start, by workers that load their files themselves
/** Light houses that the build has ready, for devices without the memory for all full ones */
const pagesLoading = config.housePages.isOn && config.start.hasWorkers && import.meta.env.PROD && !circles ? loadHousePages() : undefined
const shapes = buildShapes({ order: { settings: config, circles }, files: { area: areaLoading, signs: signsLoading, drains: drainsLoading }, cooked: pagesLoading?.then((found) => found?.cooked) })
const filesLoading = Promise.all([areaLoading, carsLoading, signsLoading, loadGlyphs(), loadTextures(), arraysLoading, loadMask('data/surfaces.png', surfacesFile), loadMask('data/surface-kinds.png'), loadPicture('data/soil.png'), drainsLoading, loadPavingPattern({ arrays: arraysLoading }), yardLampsLoading])
const renderer = new WebGPURenderer({ antialias: false, powerPreference: 'high-performance' })
const chipLoading = prepareChip()

performance.mark('files')
const [area, carData, signData, glyphs, textures, arrays, surfaces, kinds, soil, drains, pattern, yardLamps] = await filesLoading
performance.mark('files done')
await progress.begin('houses')
// before light and masts are made from the list of lamps
area.lamps.push(...yardLamps)
addDrains({ area, drains })
const built = cutArea({ area, circles })
for (const mask of [surfaces, kinds]) {
  mask.flipY = false
  mask.anisotropy = 8
}

const scene = new Scene()
const camera = new PerspectiveCamera(pickFov(), innerWidth / innerHeight, 0.1, 3000)
const environment = new Environment()
setSoilMap({ environment, picture: soil, halfX: area.halfX, halfZ: area.halfZ })
const dateSettings = findStartSettings(params)
// a date alone brings the weather of the automatic year, for the scripts that compare pictures its typical weather, and without a date the scene opens clear
const { month, day } = { ...environment.settings, ...dateSettings }
const isDateOnly = params.has('date') && !params.has('weather')
environment.change(isDateOnly && !params.has('capture') ? findAutomaticSettings({ ...environment.settings, ...dateSettings }) : { ...(isDateOnly && findUsualWeather({ month, day })), ...dateSettings })
environment.update()
const weather = new Weather(environment)
// before the page and the chip are busy; the workers of the trees do it after those
const coverJobs = new CoverJobs({ background, area, footprints: carData.cars.map(findCarCorners) })
if (needsTiles()) void coverJobs.paintTiles()
if (weather.needsShelter && config.weather.hasWetness) void coverJobs.unpackWater()
const tramDay = helpers.run('trams', { area, kinds: config.trams.kinds, lengths: { modern: tramTypes.modern.length, old: tramTypes.old.length }, isSlippery: isSlippery(environment) })
const ahead = new Vector3()
const tracks = createTrackMap({ tracks: area.tracks })
const deckTracks = createTrackMap({ tracks: area.tracks, isOnDeck: true })
const traces = new Traces(area)
const deckRoad = findDeckRoad(area)
const materials = createMaterials({ textures, arrays, pattern, surfaces, kinds, tracks, deckTracks, deckRoad, platformTurn: area.railway?.halls[0]?.angle, halfX: area.halfX, halfZ: area.halfZ, land: createLandMap(area.beyond.land), traces, environment })
performance.mark('materials')
const ground = createGround({ area: built, materials, shapes: await shapes.ground })
const street = createStreetFurniture({ area: built, materials, environment, poets: await poetsLoading, shapes: await shapes.streetParts })
performance.mark('ground,street')
const buildings = createBuildings({ area: built, signs: signData.walls, fronts: signData.fronts, mansards: signData.mansards, materials, traces, environment, pages: await pagesLoading, shapes: await shapes.houses })
// beside the page, which builds the signs meanwhile
const lampsLoading = helpers.run('lamps', describeLamps({ area, entrances: buildings.entrances }))
traces.finish()
performance.mark('buildings')
await progress.begin('ground and streets')
const signs = createSigns({ area: built, data: { ...signData, boards: signData.boards.filter(({ x, z }) => isNear({ circles, points: [[x, z]] })) }, glyphs, signWalls: buildings.signWalls, environment, lightPool: materials.lightPool })
dropEmpty(ground, buildings, street, signs)
coverScene({ roots: [ground, buildings, street, signs], except: [materials.ground, materials.glass, materials.lightPool], environment })
/** Undefined where the place has no pond, which then costs nothing */
const ponds = built.ponds?.length ? new Ponds({ ponds: built.ponds, environment, side: isPhone ? 256 : 512 }) : undefined
// after the cover, as its water has neither puddles nor a coat of snow
if (ponds) ground.add(ponds.group)
performance.mark('ground,street,signs')
// all before this is made without the chip and must not depend on the level, see prepareChip
const { gpu, chipFamily, quietRefresh, level, chipTime } = await chipLoading
performance.mark('level')
renderer.setPixelRatio(Math.min(devicePixelRatio, config.picture.pixelRatio))
renderer.setSize(innerWidth, innerHeight)
renderer.shadowMap.enabled = !loader.skips('shadows')
document.body.prepend(renderer.domElement)
loader.watch(renderer)
await progress.begin('sky and light')
// last, because the clouds are still being calculated in the background
const lighting = new Lighting({ renderer, scene, area, lampPlan: await lampsLoading, traces, environment, cloudNoise: await cloudNoise, clearSkies: await clearSkies, findRoads: (grid) => measureRoads({ surfaces, kinds, ...grid }) })
await loader.run({ name: loader.skips('sky') ? 'small sky' : 'sky', renderer, work: () => lighting.refresh() })
performance.mark('sky done')
lighting.spreadLamplight(buildings.entrances)
lighting.colourLamps({ street, lamps: built.lamps, area })
// before the first materials are prepared
const movers = new Movers({ renderer, scene, lighting, environment })
const pipeline = new ScaledPipeline({ renderer, scene, camera, environment, lighting, deckRoad, ponds: ponds?.mirrors })
// the graphics chip compiles what stands still while the processor builds the rest
const isEarly = !loader.isStepwise && config.start.compilesEarly
if (isEarly) scene.add(ground, buildings, signs, street)
const firstWarmUp = isEarly ? prepareMaterials() : undefined
await progress.begin('cars')
if (isEarly) await whenIdle()
performance.mark('cars wanted')
const cars = createParkedCars({ area, data: carData, pixels: await carPixels, circles })
coverScene({ roots: [cars], except: [], environment })
const shelter = new ShelterMap({ renderer, environment, jobs: coverJobs, area, roots: [ground, buildings, street], footprints: cars.footprints, entrances: buildings.entrances })
if (needsTiles()) shelter.prepareTiles()
const falling = new Falling({ weather, environment, camera, depth: pipeline.depth, lamps: lighting.lamps, area, entrances: buildings.entrances, signWalls: buildings.signWalls, heightAt })
const overlay = new Scene()
overlay.add(falling.scene)
pipeline.overlay = overlay
pipeline.onRebuilt = () => {
  falling.readDepth(pipeline.depth)
  fluffInAir?.readDepth(pipeline.depth)
  traffic?.readDepth(pipeline.depth)
}
const snowCaps = new SnowCaps({ environment, area, weather, masks: { surfaces, kinds, halfX: area.halfX, halfZ: area.halfZ }, roots: [buildings, street, signs], planSnow: () => planSnow({ area, cars, trees: treeKinds }), loadTops: () => buildings.loadTops() })
performance.mark('cars')
await progress.begin('trees')
const { kinds: treeKinds, grown, growing } = await forestLoading
// drawn already, unless the weather of the automatic year has changed the leaves
await leafPictures.draw(environment.settings)
const town = createTown(built)
const sight = new Sight({ town, occluders: await occludersLoading })
/** False until the page is complete */
let isRunning = false
/** For the pictures of the ponds: everything is open to it, and its numbers never meet those of the visitor, so that whoever sorts by them sorts again */
const pondSight = ponds && Object.assign(new Sight({ town, occluders: [], isOpen: true }), { version: -1e9, look: -1e9 })
if (isEarly) await whenIdle()
const trams = new TramTraffic({ types: tramTypes, glyphs: new GlyphSet(glyphs), environment, sight, movers, day: await tramDay, kinds: config.trams.kinds, plan: planTramsAgain })
// pictures of scripts show the trams of their hour standing still
trams.clock.isRunning = !params.has('capture')
/** Trams brake for the visitor too */
const visitor = { x: 0, z: 0, isWalking: false }
trams.running.lanes.visitor = visitor
/** Empty where the area has no railway */
const trains = new StandingTrains({ area, glyphs: new GlyphSet(glyphs), environment })
let forest = new Forest({ kinds: treeKinds, grown, growing, background, textures, environment, renderer, leaves: await leafPictures.take(environment.settings), prepare: prepareMaterials, onRedrawn: () => lighting.redrawShadows() })
await forest.showFirstSeason()
/** Whether the trees that stand have more than one shape per species and size */
let hasRichTrees = config.trees.mostVariants > 1
/** In the scene for good: trees that are planted again go into it, see live/remake-forest.ts */
const trees = forest.group
performance.mark('forest')
await progress.begin('lawn')
const heights = createHeightTexture(area)
const grass = new Grass({ renderer, area, surfaces, kinds, heights, tracks, environment })
const leafGround = { environment, area, surfaces, kinds, heights }
const fallenLeaves = new FallenLeaves({ renderer, ground: leafGround })
const fluffInAir = config.weather.hasLeaves ? new FluffInAir({ environment, area, heights, camera, depth: pipeline.depth }) : undefined
if (fluffInAir) overlay.add(fluffInAir.mesh)
const flyingLeaves = new FlyingLeaves({ renderer, ground: leafGround })
const tramSolids = new TramSolids(trams)
const walker = new Walker({ camera, element: renderer.domElement, area, footprints: cars.footprints, solids: { write: writeSolids } })
/** Empty until the page runs, see addPeople */
const people = new Group()
let crowd: PeopleLayer | undefined = undefined
let peopleLoading: Promise<void> | undefined = undefined
let clothesLoading: Promise<void> | undefined = undefined
/** Empty until the page runs, see addTraffic */
const driving = new Group()
let traffic: StreetCars | undefined = undefined
let trafficLoading: Promise<void> | undefined = undefined
const prints = config.prints.isOn ? new Prints({ renderer, environment, area, weather, snow: snowCaps }) : undefined
// pictures and walking checks count on the first viewpoint
const startView = Number(params.get('view') ?? (params.has('capture') ? 1 : config.start.view))
// a phone that goes step by step does this in the step of the lawn, so that a crash counts there
const lawnCompiling = loader.isStepwise || loader.skips('grass') ? undefined : grass.compile()
performance.mark('grass,walker')
await progress.begin('materials')
const adaptive = new AdaptivePicture({ renderer, pipeline })
adaptive.isOn = sharpness?.isFollowing ?? !isFixed
if (loader.skips('finish')) renderer.toneMapping = AgXToneMapping
placeWalker()
const [sky, glow] = [scene.children.filter((object) => object instanceof SkyMesh), scene.children.filter((object) => object instanceof Sprite)]
const layers = new SceneLayers({
  list: listLayers({ ground, buildings, street, signs, cars, trams: trams.group, trees: forest.group, grass: [grass.mesh], leaves: [fallenLeaves.group, flyingLeaves.mesh, ...(fluffInAir ? [fluffInAir.mesh] : [])], snow: [snowCaps, falling.scene], sky, glow, moving: [driving], people: [people], movers, shadows: lighting.shadows, lampShadows: lighting.lampShadows }),
  redrawShadows: () => lighting.redrawShadows(),
})
const view = new ViewTools({ layers, views: new SceneViews({ renderer, scene, camera, environment, pipeline, layers, bodiless: [...sky, ...glow] }) })
const speedTest = new SpeedTest({ renderer, camera, walker, pipeline, adaptive, layers, lighting, environment, trees: forest.group, ground: { material: materials.ground, scans: [arrays.colour, arrays.relief] }, forest, hint, chip: chipFamily, level, detail: describeDetail({ level: isPhone ? 'phone' : 'strong', chosen: chosenDetail }) })
const parts = {
  finish: () => undefined,
  ground: () => scene.add(ground),
  buildings: async () => {
    buildings.pages && Object.assign(buildings.pages, { onChanged: () => lighting.redrawShadows() })
    await buildings.pages?.settle({ renderer, place: camera.position, within: config.housePages.first })
    scene.add(buildings)
  },
  signs: () => scene.add(signs),
  street: () => scene.add(street),
  cars: () => scene.add(cars, trains),
  trams: () => scene.add(trams.group),
  grass: async () => {
    if (loader.isStepwise) await grass.compile()
    scene.add(grass.mesh)
  },
  trees: () => scene.add(forest.group),
  ...(config.weather.hasLeaves && { leaves: () => scene.add(fallenLeaves.group, flyingLeaves.mesh) }),

  // last, as it lies on all the others
  snow: async () => {
    performance.mark('other parts')
    await snowCaps.begin({ camera, tell: tellSnow })
    scene.add(snowCaps)
    if (loader.isStepwise) await snowCaps.prepare({ camera, tell: tellSnow })
    performance.mark('snow')
  },
}
// a phone has no room for scans and drawn sheets in plain pixels, not even for a moment: they are packed before the first picture takes them to the chip
if (isPhone) await packLaterPictures({ wait: 0, workers: 3, between: 0 })
for (const [name, work] of Object.entries(parts)) await loader.run({ name, renderer, work, prepare: prepareMaterials, draw: () => drawFrame(0) })
await firstWarmUp
// or three.js works out every place again in every picture
scene.matrixAutoUpdate = false
for (const still of [ground, buildings, signs, street, cars, snowCaps, forest.group]) keepStill(still)
// a page that opens in snow or among fallen leaves shows them from its first picture; only phones have drawn one by now, which would have asked for them
prepareCover()
await shelter.isReady
helpers.finish()
// the compiler works beside the page, so the rest of the snow costs little time here
if (loader.isStepwise) await movers.prepare()
// the shadows of movers need the maps that come with the materials, but not the snow
else await Promise.all([prepareMaterials().then(() => movers.prepare()), lawnCompiling, snowCaps.parent && snowCaps.prepare({ camera, tell: tellSnow })])
// a phone has drawn pictures before all houses and trees were there, and the shadows of the whole area are kept
lighting.redrawShadows()
forest.redrawPictures()
performance.mark('parts+warmup')
await progress.begin('first picture')
await view.read(params)
// from here on the detail changes while the page runs
const detail = new LiveDetail({
  isPhone, level, chosen: chosenDetail, skipped: loader.skipped, tryAll, settle: settleDetail,
  changes: createPartChanges({ renderer, scene, pipeline, lighting, environment, views: view.views, textures, arrays, materials, area, ground, cars, grass, fallenLeaves, flyingLeaves, fluffInAir, remakeForest: plantAgain }),
  remakePicture: (work) => remakePicture({ renderer, pipeline, isPlain: loader.skips('finish'), ...work }),
  findLevel: () => findLevel({ renderer, pipeline, chip: chipFamily, usualScale }),
  onShown: showDetail,
})
// the picture and walking scripts look inside the running app
const panel = params.has('capture') ? undefined : createSettingsPanel({ environment, weather, adaptive, lampShadows: lighting.lampShadows, movers, pipeline, view, detail })

panel?.addSection(createSpeedTestSection({ start: () => speedTest.start() }))
if (place.traffic.trams) panel?.addSection(createTramsSection({ kinds: config.trams.kinds, take: chooseTrams }))
if (place.traffic.people) panel?.addSection(createPeopleSection({ people: config.people, take: choosePeople }))
if (!circles && place.traffic.cars) panel?.addSection(createTrafficSection({ traffic: config.traffic, take: chooseTraffic }))
if (!panel) Object.assign(window, { inspect: { sight, buildings, street, forest, renderer, scene, camera, walker, area, cars, trams, movers, signs, trees: forest.group, pipeline, shadows: lighting.shadows, lighting, environment, weather, view, textureScale, findWeather, shelter, falling, snowCaps, prints, config, adaptive, quietRefresh, level, chipTime, detail, GPUTimer, heightAt, drawFrame, kit: { Mesh, PlaneGeometry, MeshStandardNodeMaterial } } })
// drawing every viewpoint once prepares the materials now, instead of with a hitch on the first visit
for (const index of circles || !config.start.warmsShapes ? [] : config.views.keys()) {
  walker.goToView(index)
  drawFrame(0)
  await nextFrame()
  if (index === 0) performance.mark('first picture')
}
placeWalker()
loader.takePlace()
// the very first picture of the visit, so that nothing of it is still on its way to the chip when the loading screen leaves
drawFrame(0)
if (isPhone) await loader.settle(renderer)
loader.finish()
loader.follow(() => walker.place)
walker.connect({ onStart: () => { hint.hidden = true } })
if (isPhone) createTouchControls({ walker, element: renderer.domElement, settings: panel?.switcher })
// a measurement keeps the picture free
if (!params.has('measure')) panel?.openAtStart()

performance.mark('six views drawn')
// what the next visit can use is put away once this one runs
endStart()
// scans and drawn sheets take less room on the graphics chip from then on
void packLaterPictures()
void siteFiles.clean()
const timer = new Timer()
const queue = new FrameQueue(renderer)
let frames = 0
let since = performance.now()

window.addEventListener('resize', onResize)
hint.hidden = isPhone
if (isPhone && wasLowered()) tellLowered(hint)
else hint.textContent = 'Hold the left button to look around · WASD move · Shift run · F fly · 1–6 viewpoints · G weather and time · L next look'
// the address ?phone&measure times the parts of the picture on this device and reports a table, see measure/speed-test.ts
if (params.has('measure')) speedTest.startSoon({ wanted: params.get('measure'), steps: params.get('steps') })
isRunning = true
/** Sharpness for a device that froze or does not keep up */
const coarse = 0.5
/** What is heavy and comes after the first picture, one thing at a time */
const late = new LateSteps({ isOn: !params.has('capture') && !params.has('measure'), settle: settleChip, onStuck: easePicture })
if (late.holds(firstStep)) pipeline.setScale(coarse)
if (late.frozen) tellFrozen(late.frozen)
else if (wasKilled && !brokenOff) showFreezeNote({ text: 'The phone closed this page last time, most likely for lack of memory.', lines: () => describeFreeze('walking') })
renderer.setAnimationLoop(onFrame)
progress.finish()
/** Whatever comes late waits for frames that flow */
const flowing = late.run({ step: firstStep, work: nextFrame })
/** False while people are still on their way */
let hasPeople = !config.people.isOn
if (config.people.isOn) peopleLoading ??= late.run({ step: 'people', work: addPeople, after: flowing })
/** The same for the driving cars; a preview of a few places has no streets for them */
let hasTraffic = !config.traffic.isOn || circles !== undefined
if (!hasTraffic) trafficLoading ??= late.run({ step: 'traffic', work: addTraffic, after: late.holds('people') ? flowing : peopleLoading ?? flowing })

/** People come last, so that nobody waits for them; without them the place goes on as it is */
async function addPeople() {
  await whenIdle()
  const { startPeople } = await import('./crowd/start-people')
  const made = await startPeople({ renderer, area, weather, snow: snowCaps, movers, trams })
  // making them and listing their materials each take the page a while, so a picture comes in between
  await nextFrame()
  people.add(made.group)
  const isShown = people.visible
  const posing = made.compile()
  await warmUpLate({ scene, pipeline, object: people })
  // nobody is drawn before the chip can pose them
  people.visible = false
  await posing
  people.visible = isShown
  crowd = made
  followChoice(made)
  if (!panel) Object.assign(Reflect.get(window, 'inspect'), { crowd: made })
  hasPeople = true
}

/** Clothes for another season come when the weather asks for them, prepared beside the page */
async function changeClothes(layer: PeopleLayer) {
  const clothes = await layer.fetchClothes()
  const made = layer.unpack(clothes)
  await warmUpLate({ scene, pipeline, object: made })
  layer.group.add(made)
  layer.wear(clothes)
  clothesLoading = undefined
}

/** Cars come after the people, who are then on their way already, and only where nobody looks */
async function addTraffic() {
  await whenIdle()
  const loading = import('./traffic/start-traffic')
  if (!late.holds('people')) await Promise.allSettled([peopleLoading])
  const { startTraffic } = await loading
  const made = await startTraffic({ area, maps: cars.maps, trams, movers, environment, weather, camera, depth: pipeline.depth, density: config.traffic.density })
  // pictures of scripts want them to stand still, as the trams
  made.isRunning = !params.has('capture')
  driving.add(made.group)
  overlay.add(made.spray)
  const isShown = driving.visible
  await warmUpLate({ scene, pipeline, object: driving })
  driving.visible = isShown
  traffic = made
  followTraffic(made)
  if (!panel) Object.assign(Reflect.get(window, 'inspect'), { traffic: made })
  hasTraffic = true
}

function chooseTraffic(chosen: ChosenTraffic) {
  keepTraffic(chosen)
  Object.assign(config.traffic, chosen)
  if (traffic) followTraffic(traffic)
  else if (chosen.isOn) trafficLoading ??= late.run({ step: 'traffic', work: addTraffic })
}

function followTraffic(made: StreetCars) {
  made.density = config.traffic.density
  made.isOn = config.traffic.isOn
  joinStreets()
}

/** Lets cars and people see each other, as far as both are there */
function joinStreets() {
  if (crowd) crowd.street.cars = traffic?.isOn ? traffic.traffic : undefined
  traffic?.meet(crowd?.isOn ? crowd.people : undefined)
}

/** Trams and driving cars stop the visitor */
function writeSolids(out: SolidBox[]) {
  tramSolids.write(out)
  if (traffic?.isOn && driving.visible) writeCarSolids({ cars: traffic.traffic, numbers: traffic.numbers, near: camera.position, out })
}

function choosePeople(chosen: ChosenPeople) {
  keepPeople(chosen)
  Object.assign(config.people, chosen)
  if (crowd) followChoice(crowd)
  else if (chosen.isOn) peopleLoading ??= late.run({ step: 'people', work: addPeople })
}

function followChoice(layer: PeopleLayer) {
  layer.share = config.people.share
  layer.isOn = config.people.isOn
  joinStreets()
}

/** The speed test reports the detail of now, and the kept sun shadows are drawn once more of everything as it stands */
function showDetail(isChanged: boolean) {
  speedTest.follow({ level: detail.level, detail: describeDetail(detail) })
  if (isChanged) lighting.redrawShadowsInTurns()
}

/** Other trees after their detail has changed what they are made of. A phone has room for the old trees beside the new ones while one of the two forests is the light one, with a single shape per species and size, which the steps of the detail always give; two full ones would not fit */
async function plantAgain() {
  const isRich = config.trees.mostVariants > 1
  const isTight = isPhone && isRich && hasRichTrees
  hasRichTrees = isRich
  forest = await remakeForest({ before: forest, holder: trees, area, circles, textures, environment, renderer, scene, pipeline, camera, sight, lighting, prepareAll: prepareMaterials, isTight })
  speedTest.follow({ forest })
  if (!panel) Object.assign(Reflect.get(window, 'inspect'), { forest })
}

/** What the config needs after the detail is in it, at the start and after every change of it: a sky that crashed this phone stays small */
function settleDetail() {
  if (loader.skips('sky')) Object.assign(config.clouds, { picture: 256, steps: 12 })
  applyMeasuredSettings()
}

/** Steps that a crash left out are built into the start, so the page loads again for them */
function tryAll() {
  loader.forgetSkipped()
  loader.startAgain()
}

/** Nobody should take the light picture for the full one */
function tellLowered(hint: HTMLElement) {
  hint.hidden = false
  hint.textContent = 'Light detail, because the page crashed before. Change it in the panel: Advanced, Detail part by part.'
  setTimeout(() => { hint.hidden = true }, 9000)
}

/** Single settings from the address, for example ?capture&set={"picture":{"hasGlow":false}} for measuring scripts, ?phone&measure&set=... for the speed test of a phone, or ?set={"upscaling":{"isFine":true}} to walk around with a trial */
function applyMeasuredSettings() {
  for (const [part, values] of Object.entries(JSON.parse(params.get('set') ?? '{}'))) Object.assign(Reflect.get(config, part), values)
  // there is no data for what the place does not have
  config.people.isOn &&= place.traffic.people
  config.traffic.isOn &&= place.traffic.cars
}

/** Where the walker stood before the page loaded itself again, else at the viewpoint of the address or where a visit begins */
function placeWalker() {
  const lastPlace = loader.readPlace()
  if (lastPlace) return walker.goToPlace(lastPlace)
  if (hasStartPlace(params)) return walker.goToStart()
  walker.goToView(startView - 1)
}

function chooseTrams(kinds: typeof config.trams.kinds) {
  keepTramKinds(kinds)
  trams.choose(kinds)
}

/** A worker of its own, as those of the start have gone by then */
async function planTramsAgain(input: Parameters<Tasks['trams']>[0]) {
  const helper = new Background({ most: 1 })
  const day = await helper.run('trams', input)
  helper.finish()
  return day
}

/** The chip has drawn what it was given, or takes so long that nobody should wait for it */
async function settleChip() {
  const { backend } = renderer
  if ('device' in backend && backend.device instanceof GPUDevice) await backend.device.queue.onSubmittedWorkDone()
}

/** The chip has not finished a frame for seconds, so the next ones are smaller */
function easePicture(step: string) {
  pipeline.setScale(Math.min(pipeline.scale, coarse))
  reportProblem(`no frame for seconds in the step ${step}`)
  showFreezeNote({ text: 'This device did not keep up, so the picture is less sharp now.', lines: () => describeFreeze(step) })
}

/** What the last visit could not do waits until somebody asks for it */
function tellFrozen({ step, held, seconds, memory }: NonNullable<LateSteps['frozen']>) {
  const left = [...new Set([...held, step])].filter((name) => name !== '').join(', ')
  const lines = () => describeFreeze(`${left}, ${seconds} s after the start, ${memory} MB of script memory`)
  showFreezeNote({ text: left.includes(firstStep) ? 'The last visit stopped right after the first picture. Now it is less sharp, and people and traffic are left out.' : `An earlier visit stopped at this step: ${left}. It is left out for now.`, lines, action: { label: 'Load it now', run: () => late.release() } })
}

/** Before the graphics chip answers, so that the text stands there even if this start fails as well */
function tellBrokenOff(step: string) {
  showFreezeNote({ text: `The last start was broken off at: ${step}.${wasLowered() ? ' This one is lighter.' : ''}`, lines: () => [`broken off at: ${step}`, describeDetail({ level: 'phone', chosen: chosenDetail }), ...describeBrowser()] })
}

function describeFreeze(step: string) {
  return [`stopped at: ${step}`, `detail level ${detail.level}, sharpness ${Math.round(pipeline.scale * 100)}%`, navigator.userAgent, ...describeDevice({ renderer, chip: chipFamily })]
}

/** Waits for the graphics chip and sets the detail that suits it. The page builds houses and streets meanwhile, so these read nothing that detail-parts.ts changes for a laptop */
async function prepareChip() {
  const [adapter] = await Promise.all([adapterLoading, renderer.init()])
  performance.mark('chip')
  // laptops often hand the browser their slower chip, so the stats line names it
  const gpu = adapter?.info.vendor ?? 'unknown'
  /** The family of the chip as well, for the table of the speed test */
  const chipFamily = `${gpu} ${adapter?.info.architecture ?? ''}`
  drawRanges(renderer)
  readPackedLists(renderer)
  joinSubmits(renderer)
  const quietRefresh = new QuietRefresh(renderer)
  const { level, time: chipTime } = isPhone ? { level: 'phone', time: undefined } : await pickLevel({ renderer, isFixed, chip: chipFamily })
  if (!isPhone) applyDetail({ level, chosen: chosenDetail })
  if (level === 'laptop') applyLaptopSettings()
  if (sharpness) config.picture.scale = sharpness.scale
  // without this, a chip draws only the first shape of a shared mesh
  if (!renderer.hasFeature('indirect-first-instance')) config.trees.isShared = false
  applyMeasuredSettings()
  return { gpu, chipFamily, quietRefresh, level, chipTime }
}

function tellSnow(detail: string) {
  progress.write({ step: 'materials', detail })
}

async function growForest(area: Area) {
  const kinds = planForest(area).map((kind) => ({ ...kind, trees: kind.trees.filter(({ position: { x, z } }) => isNear({ circles, points: [[x, z]] })) })).filter(({ trees }) => trees.length > 0)
  // the first picture needs the trees as they look on the date on which the page opens, the forest grows the others when a season asks for them
  const settings = { ...config.environment, ...findStartSettings(params) }
  const jobs = kinds.map(({ name, height, seed }) => {
    const species = treeSpecies[name]
    const look = { species, foliage: findFoliage({ species, settings }) }
    return {
      leafy: needsLeafyTree(look) ? background.run('tree', { name, height, seed, ...findTreeOptions() }) : undefined,
      bare: needsBareTree(look) ? background.run('bareTree', { name, height, seed, hasFineTwigs: config.trees.hasFineTwigs }) : undefined,
    }
  })
  // after the trees, which take longer
  void leafPictures.draw(settings)
  return { kinds, grown: await Promise.all(jobs.map(({ leafy }) => leafy)), growing: jobs.map(({ bare }) => bare) }
}

/** A phone has no room for the unpacked maps */
function loadMask(path: string, file?: Promise<Blob>): Promise<Texture> {
  return isPhone ? loadPackedMask({ path, file, background: helpers }) : loadMap(path, file)
}

async function loadCars(): Promise<ParkedCarData> {
  const response = await siteFiles.load('data/parked-cars.json')
  if (!response.ok) throw new Error('Parked car data is missing, run scripts/bake-parked-cars.py')
  return chooseLocalCars(await response.json())
}

async function loadArea(): Promise<Area> {
  const response = await siteFiles.load('data/area.json')
  if (!response.ok) throw new Error('Area data is missing, run scripts/bake-area.py')
  const data: Area = await response.json()
  checkArea(data)
  return data
}

async function loadSigns(): Promise<SignData> {
  const response = await siteFiles.load('data/signs.json')
  if (!response.ok) throw new Error('Sign data is missing, run scripts/bake-signs.py')
  return response.json()
}

async function loadDrains(): Promise<DrainData> {
  const response = await siteFiles.load('data/drains.json')
  if (!response.ok) throw new Error('Drains are missing, run scripts/bake-water.py')
  return response.json()
}

async function loadGlyphs(): Promise<GlyphData> {
  const response = await siteFiles.load('data/glyphs.json')
  if (!response.ok) throw new Error('Letters of the signs are missing, run scripts/bake-signs.py')
  return response.json()
}

/** Ground level, or the bridge above it, for the picture and walking scripts */
function heightAt({ x, z, isBelow = false }: { x: number; z: number; isBelow?: boolean }) {
  return floorHeight({ area, x, z, feet: isBelow ? -Infinity : Infinity })
}

function onFrame() {
  // the timer stands still too, so the next frame moves on by the whole time
  if (queue.isFull) return
  timer.update()
  drawFrame(Math.min(timer.getDelta(), 0.1))
  void queue.follow()
  late.beat()
  frames++
  const now = performance.now()
  if (now - since < 1000) return
  const { x, z } = camera.position
  const chip = adaptive.time
  adaptive.update()
  if (stats) stats.textContent = `${gpu} · ${Math.round((frames * 1000) / (now - since))} fps · ${chip.toFixed(1)} ms · ${detail.level} · sharpness ${Math.round(pipeline.scale * 100)}% · ${(renderer.info.render.triangles / 1e6).toFixed(1)}M triangles · x ${x.toFixed(0)} z ${z.toFixed(0)}`
  if (isPhone && Number(document.body.dataset.seconds ?? 0) % 4 === 2) reportProblem(`${stats?.textContent} · ${innerWidth}x${innerHeight} · pixels per point ${renderer.getPixelRatio().toFixed(2)} · without: ${loader.skipped.join(', ') || 'nothing'}`)
  // the picture scripts wait for these seconds, so they get all of the snow
  if (!params.has('capture') || (snowCaps.isReady && hasPeople && hasTraffic && buildings.pages?.isReady() !== false)) document.body.dataset.seconds = String(Number(document.body.dataset.seconds ?? 0) + 1)
  frames = 0
  since = now
}

function drawFrame(seconds: number) {
  speedTest.beginFrame()
  walker.update(seconds)
  sight.update(camera)
  // before everything that switches lamps on or off, so that all of it shows the same hour
  environment.update()
  if (ponds && isRunning) ponds.update(viewPonds)
  forest.update({ camera, sight, drawnHeight: renderer.domElement.height * pipeline.scale })
  ground.update(sight)
  buildings.pages?.update({ renderer, place: camera.position })
  buildings.update(sight)
  street.update(sight)
  cars.update({ camera, sight })
  visitor.x = camera.position.x
  visitor.z = camera.position.z
  visitor.isWalking = walker.isOnFoot
  trams.update(seconds)
  trains.update()
  signs.update(camera)
  followWind({ environment, seconds })
  if (grass.mesh.parent) grass.update({ camera, sight })
  weather.update(seconds)
  prepareCover()
  if (crowd?.lacksClothes) clothesLoading ??= changeClothes(crowd)
  crowd?.update({ seconds, camera, sight, place: walker.place })
  traffic?.update({ seconds, camera, sight, place: walker.place })
  if (fallenLeaves.group.parent) {
    fallenLeaves.update(camera)
    flyingLeaves.update({ camera, seconds })
  }
  falling.update(seconds)
  fluffInAir?.update(seconds)
  overlay.visible = falling.scene.visible || fluffInAir?.mesh.visible === true || traffic?.spray.visible === true
  if (snowCaps.parent) snowCaps.update({ position: camera.position, sight })
  prints?.update({ seconds, camera, isOnFoot: walker.isOnFoot, people: crowd })
  lighting.follow({ position: camera.position, ahead: camera.getWorldDirection(ahead), seconds })
  movers.update({ camera, seconds })
  speedTest.beginPicture()
  adaptive.measure(drawPicture)
  speedTest.endFrame()
}

/** What takes the pictures of the ponds: the place without people and driving cars, which would stay in them */
function viewPonds(): PondView {
  return { renderer, scene, pass: pipeline.scenePass, show: showAround }
}

/** Sorts the place for another camera than the visitor's, whose own turn comes after it in the same frame */
function showAround(camera: PerspectiveCamera) {
  if (!ponds || !pondSight) throw new Error('Only ponds need the place from elsewhere')
  const hidden = [ponds.group, people, driving].filter(({ visible }) => visible)
  for (const object of hidden) object.visible = false
  const release = lighting.shadows.hold()
  pondSight.update(camera)
  forest.update({ camera, sight: pondSight, drawnHeight: ponds.mirrors[0].cube.height })
  ground.update(pondSight)
  buildings.update(pondSight)
  street.update(pondSight)
  cars.update({ camera, sight: pondSight })
  return () => {
    release()
    for (const object of hidden) object.visible = true
  }
}

/** On its own, because the chip waits for the processor between this and the work before it, which must not count as its time */
function drawPicture() {
  if (loader.skips('finish')) renderer.render(scene, camera)
  else view.draw(() => pipeline.render())
}

/** Paints what snow, water, leaves and fluff need as soon as there is any of them */
function prepareCover() {
  if (weather.needsShelter) shelter.prepare()
  if (needsTiles()) shelter.prepareTiles()
}

function needsTiles() {
  const { litter, fluff, pollen } = environment.uniforms
  return weather.needsShelter || litter.value + fluff.value + pollen.value > 0
}

async function prepareMaterials() {
  if (config.start.hasWarmUp && !loader.skips('finish')) await warmUp({ scene, pipeline })
}

/** Lets the compiler be fed first; browsers without idle times just take the next turn */
function whenIdle() {
  return new Promise<unknown>((resolve) => ('requestIdleCallback' in window ? requestIdleCallback(resolve, { timeout: 1500 }) : setTimeout(resolve)))
}

/** Upright screens are so narrow that they need a taller view */
function pickFov() {
  return innerWidth < innerHeight ? 80 : 65
}

function onResize() {
  camera.fov = pickFov()
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
}
