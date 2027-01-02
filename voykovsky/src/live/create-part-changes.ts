import type { Object3D, Scene, WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import { keepStill } from '../culling/keep-still'
import type { Environment } from '../environment/environment'
import type { FallenLeaves } from '../litter/fallen-leaves'
import type { FluffInAir } from '../litter/fluff-in-air'
import type { FlyingLeaves } from '../litter/flying-leaves'
import type { Materials } from '../materials/create-materials'
import type { GroundArrays } from '../materials/load-ground-arrays'
import type { TextureLibrary } from '../materials/load-textures'
import { resizeWeathering } from '../materials/load-weathering'
import { mirrorAgain } from '../materials/mirror-scene'
import { resizeGroundArrays } from '../materials/resize-ground-arrays'
import { resizeTextures } from '../materials/resize-textures'
import { nextFrame } from '../next-frame'
import type { DetailName } from '../pick-detail'
import type { Lighting } from '../rendering/lighting'
import type { ScaledPipeline } from '../rendering/scaled-pipeline'
import { needNormals } from '../rendering/scene-normals'
import type { SceneViews } from '../view-modes/scene-views'
import { warmUp } from '../warm-up'
import { coverScene } from '../weather/cover-scene'
import type { Area } from '../world/area'
import { remakeSkyline } from '../world/create-backdrop'
import { fitCarShades } from '../world/fit-car-shades'
import type { Grass } from '../world/grass'
import type { Follow, PartChange } from './live-detail'
import { prepareBeside } from './prepare-beside'

/** What the changes work on; all of it is there once the page runs */
export interface LiveTools {
  renderer: WebGPURenderer
  scene: Scene
  pipeline: ScaledPipeline
  lighting: Lighting
  environment: Environment
  views: SceneViews
  textures: TextureLibrary
  arrays: GroundArrays
  materials: Materials
  area: Area
  /** The group that createGround made, and the parked cars */
  ground: Object3D
  cars: Object3D
  grass: Grass
  fallenLeaves: FallenLeaves
  flyingLeaves: FlyingLeaves
  fluffInAir: FluffInAir | undefined
  /** Plants all trees again for what config.trees and config.farTrees say now, see remake-forest.ts */
  remakeForest: () => Promise<void>
}

/** What of a part the picture shows, where only some of its values need long work */
interface Shown { scans: number; groundScans: number; trees: string }

/** For each part of detail-parts.ts, what brings the running picture in line with the config after a step of it has changed it. Each does only what its part needs and leaves position, view, time, weather, people and traffic alone */
export function createPartChanges(tools: LiveTools): Record<DetailName, PartChange> {
  const shown: Shown = { scans: config.picture.texturePixels, groundScans: config.picture.groundPixels, trees: describeTrees() }
  return {
    points: () => tools.renderer.setPixelRatio(Math.min(devicePixelRatio, config.picture.pixelRatio)),
    // every mesh of the town reads its distances when it sorts its parts
    houses: () => undefined,
    views: () => tools.views.remake(),
    ahead: () => warmShapes(tools),
    glow: () => ({ needs: 'steps' }),
    // the maps get their sizes one after the other; the number of samples is a number that the programs are given
    sunShadows: () => tools.lighting.resizeShadows(),
    corners: () => changeCorners(tools),
    sky: () => changeSky(tools),
    skyline: () => changeSkyline(tools),
    litter: () => changeLitter(tools),
    lawn: () => tools.grass.remake((object) => prepareBeside({ ...tools, object })),
    textures: () => changeTextures({ tools, shown }),
    trees: () => changeTrees({ tools, shown }),
  }
}

/** All shapes go to the graphics chip now and not when they are first seen; what is there already stays, so nothing is to do for the light step */
async function warmShapes({ scene, pipeline }: LiveTools) {
  if (config.start.warmsShapes) await warmUp({ scene, pipeline })
}

/** Dark corners are a finishing step that reads the normals of the scene; water mirrors and the shade below cars lean on them. Programs that write normals go on doing so while the corners are off, so only the finishing steps are put together again; only where the page started without them, every program has to be built again to switch them on */
function changeCorners({ scene, cars }: LiveTools): Follow {
  fitCarShades(cars)
  if (!config.picture.hasOcclusion || !needNormals()) return { needs: 'steps' }
  mirrorAgain(scene)
  return { needs: 'programs' }
}

/** The clouds are marched again piece by piece, and the light of the hours after them; the sky before stays until then */
async function changeSky({ lighting, environment }: LiveTools) {
  lighting.day.forget()
  environment.change({})
  do await nextFrame()
  while (environment.isBusy)
}

async function changeSkyline({ ground, area, materials, environment, ...tools }: LiveTools) {
  const backdrop = ground.getObjectByName('backdrop')
  if (!backdrop) throw new Error('The ground has no backdrop')
  const first = await remakeSkyline({ backdrop, area, materials })
  for (const object of first) {
    // as the start does with everything it builds
    coverScene({ roots: [object], except: [], environment })
    keepStill(object)
    const { parent } = object
    await prepareBeside({ ...tools, object })
    parent?.add(object)
  }
}

async function changeLitter({ fallenLeaves, flyingLeaves, fluffInAir, ...tools }: LiveTools) {
  const prepare = (object: Object3D) => prepareBeside({ ...tools, object })
  fluffInAir?.remake()
  await fallenLeaves.remake(prepare)
  await flyingLeaves.remake(prepare)
}

/** The scans of walls, roofs and bark, and beside them those of the ground: workers unpack and pack both, and each picture takes the place of its old size in the texture it has */
async function changeTextures({ tools: { textures, arrays }, shown }: { tools: LiveTools; shown: Shown }) {
  const { texturePixels, groundPixels } = config.picture
  const [hasOtherScans, hasOtherGround] = [texturePixels !== shown.scans, groundPixels !== shown.groundScans]
  Object.assign(shown, { scans: texturePixels, groundScans: groundPixels })
  await Promise.all([hasOtherScans && resizeTextures({ library: textures, between: nextFrame }), hasOtherScans && resizeWeathering(), hasOtherGround && resizeGroundArrays(arrays)])
}

/** The distances of the detail levels are read in every frame; other shapes and pictures of far trees need the trees planted again */
async function changeTrees({ tools: { remakeForest }, shown }: { tools: LiveTools; shown: Shown }) {
  const trees = describeTrees()
  if (trees === shown.trees) return
  shown.trees = trees
  await remakeForest()
}

function describeTrees() {
  const { trees: { mostVariants }, farTrees: { isOn, from } } = config
  // where pictures are off, their distance changes nothing
  return [mostVariants, isOn, isOn ? from : 0].join()
}
