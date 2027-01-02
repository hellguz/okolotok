import { BufferAttribute, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OrthographicCamera, RendererUtils, Scene, type WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { createStampMaterial } from './create-stamp-material'

const nothing = new Color(0, 0, 0)

/** Draws lists of prints into the picture around the visitor, all of a list in one draw call. Nothing is made before the first print */
export class PrintPicture {
  readonly places: Float32Array
  readonly looks: Float32Array
  private renderer: WebGPURenderer
  private map: Environment['cover']['prints']
  private stage = new Scene()
  private camera = new OrthographicCamera()
  private lists: InstancedBufferAttribute[]
  private geometry = new InstancedBufferGeometry()

  constructor({ renderer, map }: { renderer: WebGPURenderer; map: Environment['cover']['prints'] }) {
    this.renderer = renderer
    this.map = map
    const { drawn, pixels } = config.prints
    this.places = new Float32Array(drawn * 4)
    this.looks = new Float32Array(drawn * 4)
    this.lists = [new InstancedBufferAttribute(this.places, 4), new InstancedBufferAttribute(this.looks, 4)]
    for (const list of this.lists) list.setUsage(DynamicDrawUsage)
    this.geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3))
    this.geometry.setIndex([0, 1, 2, 0, 2, 3])
    this.geometry.setAttribute('place', this.lists[0])
    this.geometry.setAttribute('look', this.lists[1])
    const mesh = new Mesh(this.geometry, createStampMaterial({ middle: map.middle, reach: map.reach, texel: (map.reach * 2) / pixels }))
    mesh.frustumCulled = false
    this.stage.add(mesh)
  }

  /** Draws the first prints of the lists; isFresh empties the picture before */
  draw({ count, isFresh }: { count: number; isFresh: boolean }) {
    if (count === 0 && !isFresh) return
    for (const list of this.lists) {
      list.clearUpdateRanges()
      list.addUpdateRange(0, count * 4)
      list.needsUpdate = count > 0
    }
    this.geometry.instanceCount = count
    this.stage.visible = count > 0
    const { renderer } = this
    const state = RendererUtils.saveRendererState(renderer)
    RendererUtils.resetRendererState(renderer, state)
    renderer.setClearColor(nothing, 0)
    renderer.autoClear = isFresh
    renderer.setRenderTarget(this.map.target)
    renderer.render(this.stage, this.camera)
    RendererUtils.restoreRendererState(renderer, state)
  }
}
