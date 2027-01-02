import { AlwaysDepth, BufferAttribute, BufferGeometry, DepthTexture, DynamicDrawUsage, Matrix4, Mesh, NoBlending, NodeMaterial, RendererUtils, type Scene, type TextureNode, Vector3, type WebGPURenderer } from 'three/webgpu'
import { ivec2, positionGeometry, screenCoordinate, texture, vec4 } from 'three/tsl'
import type { ShadowLevel } from '../rendering/cached-shadow-node'
import type { MoverBody } from './mover'
import { boxSlack } from './moving-thing'
import type { ShadowThing } from './shadow-thing'

/** Pixels of the map, from the upper left corner */
interface Patch { left: number; top: number; right: number; bottom: number }

/** Pixels around a body that its shadow may touch */
const margin = 2
/** Pictures without any mover after which the memory is given back */
const patience = 300
/** Bodies of all movers in one map */
const mostPatches = 64

/**
 * Movers in one of the kept shadow maps. In every picture the spots that they covered before are filled again from a copy of the map without movers, and then they are drawn in their new places.
 * So the still area is never drawn again, no material reads one more map, and the edges are those of all other shadows.
 */
export class ShadowSquare {
  readonly level: ShadowLevel
  private renderer: WebGPURenderer
  private scene: Scene
  /** The map without movers, and whether it is that of now */
  private twin: DepthTexture | undefined = undefined
  private isFresh = false
  /** One texel stands in for the copy, so that the shader is known before the first mover comes */
  private noDepths = new DepthTexture(1, 1)
  private depths = texture(this.noDepths)
  private restorer = createRestorer(this.depths)
  private shown: Patch[] = []
  /** Side of the map that the shown patches were measured in */
  private shownSize = 0
  private wanted: ShadowThing[] = []
  private idle = 0
  private view = new Matrix4()
  private corner = new Vector3()

  constructor({ renderer, scene, level }: { renderer: WebGPURenderer; scene: Scene; level: ShadowLevel }) {
    this.renderer = renderer
    this.scene = scene
    this.level = level
    scene.add(this.restorer)
    level.node.onDrawn = () => this.addAgain()
  }

  /** True while there is nothing to draw, to fill again or to give back */
  get isIdle() {
    return this.shown.length === 0 && !this.twin
  }

  /** Call once per picture, before it is drawn */
  show(things: ShadowThing[]) {
    this.wanted = things
    // the map is about to be drawn anew and asks for the movers then
    if (!this.level.light.shadow.needsUpdate) this.draw()
  }

  /** The kept map has just been drawn anew, without movers */
  private addAgain() {
    this.shown = []
    this.isFresh = false
    if (this.wanted.length > 0) this.draw()
  }

  private draw() {
    const { map, camera } = this.level.light.shadow
    if (!map?.depthTexture) return
    // a map that got another size is drawn anew soon, and patches of the old size lie outside of it
    if (map.width !== this.level.light.shadow.mapSize.x) return
    if (this.shownSize !== map.width) this.shown = []
    this.shownSize = map.width
    this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const patches = this.wanted.flatMap(({ parts: { bodies } }) => bodies.flatMap((body) => this.findPatch(body) ?? [])).slice(0, mostPatches)
    if (patches.length + this.shown.length === 0) {
      this.rest()
      return
    }
    this.idle = 0
    const { renderer, scene } = this
    const state = RendererUtils.saveRendererState(renderer)
    RendererUtils.resetRendererState(renderer, state)
    renderer.setRenderTarget(map)
    this.copyStill(map.depthTexture)
    this.fillRestorer(this.shown)
    for (const object of scene.children) object.visible = object === this.restorer && this.shown.length > 0
    for (const { casters } of this.wanted) for (const { mesh } of casters) mesh.visible = true
    const { left, top, right, bottom } = joinPatches([...this.shown, ...patches])
    map.scissor.set(left, top, right - left, bottom - top)
    map.scissorTest = true
    renderer.autoClear = false
    renderer.render(scene, camera)
    map.scissor.set(0, 0, map.width, map.height)
    map.scissorTest = false
    RendererUtils.restoreRendererState(renderer, state)
    this.shown = patches
  }

  /** Whatever movers are in the map now came after the copy, so it is only made while there are none */
  private copyStill(still: DepthTexture) {
    // the detail part of the sun shadows can give the map another size
    if (this.twin && this.twin.image.width !== still.image.width) this.forgetTwin()
    if (this.isFresh && this.twin) return
    if (!this.twin) {
      this.twin = new DepthTexture(still.image.width, still.image.height, still.type)
      this.twin.name = 'Shadow without movers'
      this.depths.value = this.twin
    }
    this.renderer.copyTextureToTexture(still, this.twin)
    this.isFresh = true
  }

  private rest() {
    if (!this.twin) return
    this.idle++
    if (this.idle < patience) return
    this.forgetTwin()
  }

  private forgetTwin() {
    this.depths.value = this.noDepths
    this.twin?.dispose()
    this.twin = undefined
    this.isFresh = false
    this.idle = 0
  }

  /** Where a body is in the map, undefined outside of it */
  private findPatch({ follows, from, to, width, height }: MoverBody): Patch | undefined {
    const size = this.level.light.shadow.mapSize.x
    const patch = { left: size, top: size, right: 0, bottom: 0 }
    for (const x of [from - boxSlack, to + boxSlack]) {
      for (const side of [-1, 1]) {
        for (const y of [-boxSlack, height]) {
          this.corner.set(x, y, side * (width / 2 + boxSlack)).applyMatrix4(follows.matrixWorld).applyMatrix4(this.view)
          const [column, row] = [(this.corner.x * 0.5 + 0.5) * size, (0.5 - this.corner.y * 0.5) * size]
          patch.left = Math.min(patch.left, Math.floor(column) - margin)
          patch.right = Math.max(patch.right, Math.ceil(column) + margin)
          patch.top = Math.min(patch.top, Math.floor(row) - margin)
          patch.bottom = Math.max(patch.bottom, Math.ceil(row) + margin)
        }
      }
    }
    patch.left = Math.max(patch.left, 0)
    patch.top = Math.max(patch.top, 0)
    patch.right = Math.min(patch.right, size)
    patch.bottom = Math.min(patch.bottom, size)
    return patch.left < patch.right && patch.top < patch.bottom ? patch : undefined
  }

  private fillRestorer(patches: Patch[]) {
    const size = this.level.light.shadow.mapSize.x
    const { geometry } = this.restorer
    const places = geometry.getAttribute('position')
    patches.forEach(({ left, top, right, bottom }, i) => {
      const [x0, x1, y0, y1] = [(left / size) * 2 - 1, (right / size) * 2 - 1, 1 - (bottom / size) * 2, 1 - (top / size) * 2]
      places.setXYZ(i * 4, x0, y0, 0)
      places.setXYZ(i * 4 + 1, x1, y0, 0)
      places.setXYZ(i * 4 + 2, x1, y1, 0)
      places.setXYZ(i * 4 + 3, x0, y1, 0)
    })
    places.needsUpdate = true
    geometry.setDrawRange(0, patches.length * 6)
  }
}

/** Rectangles that write the depths of the map without movers over whatever is there */
function createRestorer(depths: TextureNode) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(mostPatches * 12), 3).setUsage(DynamicDrawUsage))
  geometry.setIndex(Array.from({ length: mostPatches }, (_, i) => [0, 1, 2, 0, 2, 3].map((corner) => i * 4 + corner)).flat())
  geometry.setDrawRange(0, 0)
  const material = new NodeMaterial()
  Object.assign(material, { isShadowPassMaterial: true, name: 'still shadow again', blending: NoBlending, fog: false, depthFunc: AlwaysDepth })
  material.vertexNode = vec4(positionGeometry.xy, 0, 1)
  material.colorNode = vec4(0, 0, 0, 1)
  material.depthNode = depths.load(ivec2(screenCoordinate.xy)).x
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = -1
  mesh.layers.enableAll()
  mesh.visible = false
  return mesh
}

function joinPatches(patches: Patch[]) {
  return {
    left: Math.min(...patches.map(({ left }) => left)),
    top: Math.min(...patches.map(({ top }) => top)),
    right: Math.max(...patches.map(({ right }) => right)),
    bottom: Math.max(...patches.map(({ bottom }) => bottom)),
  }
}
