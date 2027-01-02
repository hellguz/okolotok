import type { Group, PerspectiveCamera, Scene, WebGPURenderer } from 'three/webgpu'
import { Background } from '../background/background'
import { keepStill } from '../culling/keep-still'
import type { Sight } from '../culling/sight'
import type { Environment } from '../environment/environment'
import type { TextureLibrary } from '../materials/load-textures'
import { nextFrame } from '../next-frame'
import { isNear, type Circle } from '../preview/is-near'
import type { Lighting } from '../rendering/lighting'
import type { ScaledPipeline } from '../rendering/scaled-pipeline'
import { Forest } from '../trees/forest'
import { LeafPictures } from '../trees/leaf-pictures'
import { planForest } from '../trees/plan-forest'
import type { Area } from '../world/area'
import { workInTurns } from '../work-in-turns'
import { prepareBeside } from './prepare-beside'

interface Input {
  /** The trees that are shown, and the group in the scene that holds theirs */
  before: Forest
  holder: Group
  area: Area
  circles: Circle[] | undefined
  textures: TextureLibrary
  environment: Environment
  renderer: WebGPURenderer
  scene: Scene
  pipeline: ScaledPipeline
  camera: PerspectiveCamera
  sight: Sight
  lighting: Lighting
  /** Prepares the materials of the whole scene, for trees that a later season adds */
  prepareAll: () => Promise<void>
  /** On a phone two forests have no room beside each other, so the one before goes first and the place stands without trees for a while */
  isTight: boolean
}

/** Plants all trees again after config.trees or config.farTrees have changed what they are made of: workers grow them and draw their leaves, the page adds one species per picture and compiles it beside the running one, and only then they take the place of the trees before, which let go of everything. Resolves to the new forest, which has to be updated in every frame from then on */
export async function remakeForest({ before, holder, area, circles, textures, environment, renderer, scene, pipeline, camera, sight, lighting, prepareAll, isTight }: Input) {
  performance.mark('trees begin')
  const kinds = planForest(area).map((kind) => ({ ...kind, trees: kind.trees.filter(({ position: { x, z } }) => isNear({ circles, points: [[x, z]] })) })).filter(({ trees }) => trees.length > 0)
  performance.mark('trees planned')
  const background = new Background({ most: 5, ahead: 16 })
  const leaves = await new LeafPictures(background).take(environment.settings)
  performance.mark('trees leaves drawn')
  if (isTight) await clear({ before, holder, lighting })
  const state = { isShown: false }
  // nothing is grown yet, so the forest grows what the date needs as it does for a new season: beside the page and a species per picture
  const made: Forest = new Forest({
    kinds, grown: kinds.map(() => undefined), growing: kinds.map(() => undefined), background, textures, environment, renderer, leaves,
    prepare: () => (state.isShown ? prepareAll() : prepareBeside({ scene, pipeline, object: made.group })),
    onRedrawn: () => lighting.redrawShadows(),
  })
  performance.mark('trees made')
  await made.whenGrown()
  performance.mark('trees grown')
  // what is left of the season, and the pictures of far trees, a piece per frame
  do {
    made.update({ camera, sight, drawnHeight: renderer.domElement.height * pipeline.scale })
    await nextFrame()
  } while (!made.isSettled)
  // leafless trees are added without their materials being prepared
  await prepareBeside({ scene, pipeline, object: made.group })
  performance.mark('trees prepared')
  // the trees before leave the picture in the turn in which the new ones come; what they held goes in turns after it, as it is much
  const leaving = isTight ? undefined : leave({ before, holder })
  holder.add(keepStill(made.group))
  state.isShown = true
  lighting.redrawShadowsInTurns()
  if (leaving) await workInTurns(leaving)
  performance.mark('trees shown')
  return made
}

async function clear({ before, holder, lighting }: { before: Forest; holder: Group; lighting: Lighting }) {
  const leaving = leave({ before, holder })
  lighting.redrawShadowsInTurns()
  await workInTurns(leaving)
}

/** Takes the trees out of the picture; the steps that are returned let go of what they held. The very first forest has its meshes in the holder itself, any later one in a group inside it */
function leave({ before, holder }: { before: Forest; holder: Group }) {
  const leaving = before.disposeInSteps()
  leaving.next()
  holder.clear()
  return leaving
}
