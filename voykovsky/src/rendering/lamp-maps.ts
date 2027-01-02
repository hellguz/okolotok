import { AlwaysDepth, Matrix4, type Node, NoBlending, NodeMaterial, PerspectiveCamera, QuadMesh, RendererUtils, RenderTarget, type Scene, Vector2, Vector3, type WebGPURenderer } from 'three/webgpu'
import { float, positionWorld, renderGroup, uniform, vec4 } from 'three/tsl'
import { config } from '../config'
import { createLampDepths } from './create-lamp-depths'
import { lampFaces, lampView } from './read-lamp-shadow'
import type { StreetLamps } from './street-lamps'

type RenderFunction = Exclude<ReturnType<WebGPURenderer['getRenderObjectFunction']>, null>

/** Kinds of shadow casters the maps show: what is visible, trees near and around the walker, closed bodies of the houses; see CachedShadowNode */
const casterLayers = [0, 1, 2, 4]
/** Metres around its post that cast nothing for a lamp right on top of it, and how far out others hang */
const post = { width: 0.35, leastArm: 0.5 }
/** Small maps on one layer */
const perLayer = 4
const nowhere = 1e6

/** The depths seen from lamps, in one texture: first the large maps, one face on each layer, then the small ones, four faces on each */
export class LampMaps {
  private renderer: WebGPURenderer
  private scene: Scene
  private lamps: StreetLamps
  private target: RenderTarget
  private camera = new PerspectiveCamera()
  private ownPost = uniform(new Vector2(nowhere, nowhere)).setGroup(renderGroup)
  private caster = createCaster(this.ownPost)
  private wiping = createWiper()
  private wiper = new QuadMesh(this.wiping)
  private drawCaster: RenderFunction

  constructor({ renderer, scene, lamps }: { renderer: WebGPURenderer; scene: Scene; lamps: StreetLamps }) {
    this.renderer = renderer
    this.scene = scene
    this.lamps = lamps
    const { all, sharp, mapSize } = config.lampShadows
    const layers = sharp * lampFaces.length + Math.ceil((all * lampFaces.length) / perLayer)
    this.target = new RenderTarget(mapSize, mapSize, { count: 0, depth: layers, useArrayDepthTexture: true })
    this.target.depthTexture = createLampDepths({ size: mapSize, layers })
    lamps.depths.value = this.target.depthTexture
    for (const layer of casterLayers) this.camera.layers.enable(layer)
    this.drawCaster = (object, ...others) => {
      if (object.castShadow) renderer.renderObject(object, ...others)
    }
  }

  /** Gives the memory back */
  dispose() {
    this.lamps.depths.value = this.lamps.noDepths
    this.target.dispose()
    this.target.depthTexture?.dispose()
    this.caster.dispose()
    this.wiping.dispose()
  }

  /** Draws what a lamp sees through one face into its map with this number */
  draw({ lamp, number, isLarge, face }: { lamp: number; number: number; isLarge: boolean; face: number }) {
    const { renderer, scene, camera, target } = this
    this.aim({ lamp, face })
    const place = number * lampFaces.length + face
    const state = RendererUtils.saveRendererState(renderer)
    RendererUtils.resetRendererState(renderer, state)
    const sceneState = RendererUtils.saveSceneState(scene)
    RendererUtils.resetSceneState(scene, sceneState)
    renderer.setClearColor(0x000000, 0)
    this.frame({ tile: isLarge ? undefined : place % perLayer })
    renderer.setRenderTarget(target, isLarge ? place : config.lampShadows.sharp * lampFaces.length + Math.floor(place / perLayer))
    if (!isLarge) {
      // clearing would take the other maps of the layer too
      renderer.autoClear = false
      this.wiper.render(renderer)
    }
    scene.overrideMaterial = this.caster
    renderer.setRenderObjectFunction(this.drawCaster)
    renderer.render(scene, camera)
    RendererUtils.restoreSceneState(scene, sceneState)
    RendererUtils.restoreRendererState(renderer, state)
  }

  /** Limits drawing to one quarter of a layer, or to none */
  private frame({ tile }: { tile: number | undefined }) {
    const { target } = this
    const { mapSize } = config.lampShadows
    const size = tile === undefined ? mapSize : mapSize / 2
    const [x, y] = tile === undefined ? [0, 0] : [(tile % 2) * size, Math.floor(tile / 2) * size]
    target.viewport.set(x, y, size, size)
    target.scissor.set(x, y, size, size)
    target.scissorTest = tile !== undefined
  }

  /** A face sees more on its outer sides than towards its neighbours */
  private aim({ lamp, face }: { lamp: number; face: number }) {
    const { camera, lamps, renderer } = this
    const { near, from, to } = lampView
    const { x, y, z, radius, postX, postZ } = lamps.read(lamp)
    const [forward, up, right] = [0, 1, 2].map((step) => new Vector3(...lampFaces[(face + step) % lampFaces.length]))
    camera.position.set(x, y, z)
    camera.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(right, up, forward.negate()))
    camera.updateMatrixWorld()
    camera.coordinateSystem = renderer.coordinateSystem
    camera.near = near
    camera.far = radius
    camera.projectionMatrix.makePerspective(from * near, to * near, to * near, from * near, near, radius, camera.coordinateSystem)
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    // the light stands for heads around the post, which would otherwise hide the ground below from it
    const isOnPost = Math.hypot(postX - x, postZ - z) < post.leastArm
    this.ownPost.value.set(isOnPost ? postX : nowhere, isOnPost ? postZ : nowhere)
  }
}

function createCaster(ownPost: Node<'vec2'>) {
  const material = new NodeMaterial()
  // the renderer then keeps the side and the holes of each surface
  Object.assign(material, { isShadowPassMaterial: true, name: 'lamp shadow', blending: NoBlending, fog: false })
  // not in colorNode, which the renderer replaces for surfaces with holes
  material.maskNode = positionWorld.xz.sub(ownPost).length().greaterThanEqual(post.width)
  material.colorNode = vec4(0, 0, 0, 1)
  return material
}

/** Sets everything in its way to the farthest depth */
function createWiper() {
  const material = new NodeMaterial()
  Object.assign(material, { name: 'lamp shadow wiper', blending: NoBlending, fog: false, depthFunc: AlwaysDepth })
  material.colorNode = vec4(0, 0, 0, 1)
  material.depthNode = float(1)
  return material
}
