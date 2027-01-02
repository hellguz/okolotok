import { BufferAttribute, Color, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, MathUtils, NearestFilter, NoBlending, NodeMaterial, PerspectiveCamera, QuadMesh, RenderTarget, Scene, Vector2, Vector4, type BufferGeometry, type Node, type Texture, type WebGPURenderer } from 'three/webgpu'
import { float, Fn, ivec2, screenCoordinate, textureLoad, uniform, vec4 } from 'three/tsl'
import { createBands } from './create-bands'
import { findPlaceTag } from './find-place-tag'
import { farTreesReady } from './find-picture-share'
import { pad, type PictureCell } from './plan-picture-atlas'

/** Something to be drawn into a picture: geometry of a tree in its own space and a material from createPictureSource */
export interface PicturePart { geometry: BufferGeometry; material: NodeMaterial; species: number }

/** Pixels drawn across for each one of the finished picture */
const fineness = 2
/** Detail level whose trees are drawn, see createBands */
const level = 2

/** Draws trees from all sides into an atlas: one texture with colour and cover, and one of half the size with normal, light and depth */
export class TreePainter {
  readonly colours: RenderTarget
  readonly infos: RenderTarget
  private renderer: WebGPURenderer
  private directions: number
  private texel: number
  private stage = new Scene()
  private camera = new PerspectiveCamera()
  /** Colour, normal with light, and depth of one tree from all sides, each times its opacity */
  private raw = new RenderTarget(1, 1, { count: 3, type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false })
  private corner = uniform(new Vector2())
  private colourQuad: QuadMesh
  private infoQuad: QuadMesh

  /** texel is the size of a pixel in metres */
  constructor({ renderer, directions, texel }: { renderer: WebGPURenderer; directions: number; texel: number }) {
    this.renderer = renderer
    this.directions = directions
    this.texel = texel
    this.colours = createAtlas('far-tree-colours')
    this.infos = createAtlas('far-tree-infos')
    this.raw.textures.forEach((texture, i) => Object.assign(texture, { name: ['output', 'info', 'depth'][i] }))
    const [colour, info, depth] = this.raw.textures
    this.colourQuad = new QuadMesh(createShrinker(gatherColour({ colour, corner: this.corner })))
    this.infoQuad = new QuadMesh(createShrinker(gatherInfo({ colour, info, depth, corner: this.corner })))
  }

  /** Draw one tree into its cells; isLast also works out the smaller versions of the whole atlas */
  paint({ parts, cell, isLast }: { parts: PicturePart[]; cell: PictureCell; isLast: boolean }) {
    const { renderer, raw, camera } = this
    const before = { target: renderer.getRenderTarget(), mrt: renderer.getMRT(), colour: renderer.getClearColor(new Color()), alpha: renderer.getClearAlpha(), clears: renderer.autoClear }
    const [width, height] = [cell.width * fineness, cell.height * fineness]
    raw.setSize(width * this.directions, height)
    this.frameTree(cell)
    const meshes = parts.map((part) => createMesh(part))
    this.stage.add(...meshes)
    // else the real trees would make way for the picture that is being drawn of them
    const ready = [...farTreesReady.array]
    farTreesReady.array.fill(0)
    renderer.setMRT(null)
    renderer.setClearColor('#000000', 0)
    renderer.setRenderTarget(raw)
    for (let i = 0; i < this.directions; i++) {
      renderer.autoClear = i === 0
      raw.viewport.set(i * width, 0, width, height)
      raw.scissor.copy(raw.viewport)
      this.goAround((i / this.directions) * Math.PI * 2)
      renderer.render(this.stage, camera)
    }
    renderer.autoClear = false
    this.shrink({ quad: this.colourQuad, target: this.colours, cell, share: 1, isLast })
    this.shrink({ quad: this.infoQuad, target: this.infos, cell, share: 0.5, isLast })
    ready.forEach((value, i) => { farTreesReady.array[i] = value })
    renderer.setRenderTarget(before.target)
    renderer.setMRT(before.mrt)
    renderer.setClearColor(before.colour, before.alpha)
    renderer.autoClear = before.clears
    this.stage.clear()
    for (const { geometry } of parts) geometry.dispose()
  }

  /** Makes room for other pictures; all have to be drawn again */
  resize({ width, height }: { width: number; height: number }) {
    this.colours.setSize(width, height)
    this.infos.setSize(width / 2, height / 2)
  }

  /** Lets go of the atlas too, when the trees are gone */
  dispose() {
    for (const one of [this.colours, this.infos, this.raw, ...[this.colourQuad.material, this.infoQuad.material].flat()]) one.dispose()
  }

  /** Frees what is only needed while drawing */
  rest() {
    this.raw.dispose()
  }

  /** From as far away as the pictures are used, so that twigs and textures are as fine as there */
  private frameTree({ width, height }: PictureCell) {
    const { full, leave } = createBands()[level]
    const distance = (full + leave) / 2
    const { camera, texel } = this
    const tall = height * texel
    camera.position.set(0, tall / 2 - pad * texel, distance)
    camera.fov = 2 * Math.atan(tall / 2 / distance) * MathUtils.RAD2DEG
    camera.aspect = width / height
    camera.near = distance - 25
    camera.far = distance + 25
    camera.updateProjectionMatrix()
  }

  /** The tree stays where it is, as its twigs turn towards the camera by themselves */
  private goAround(angle: number) {
    const { camera } = this
    const { y } = camera.position
    const distance = Math.hypot(camera.position.x, camera.position.z)
    camera.position.set(Math.sin(angle) * distance, y, Math.cos(angle) * distance)
    camera.rotation.set(0, angle, 0)
    camera.updateMatrixWorld()
  }

  private shrink({ quad, target, cell: { x, y, width, height }, share, isLast }: { quad: QuadMesh; target: RenderTarget; cell: PictureCell; share: number; isLast: boolean }) {
    const place = new Vector4(x, y, width * this.directions, height).multiplyScalar(share)
    target.viewport.copy(place)
    target.scissor.copy(place)
    target.texture.mipmapsAutoUpdate = isLast
    this.corner.value.set(place.x, place.y)
    this.renderer.setRenderTarget(target)
    quad.render(this.renderer)
  }
}

function createAtlas(name: string) {
  const atlas = new RenderTarget(8, 8, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter })
  atlas.texture.name = name
  return atlas
}

/** Real materials ask each tree for its place, species and detail level */
function createMesh({ geometry, material, species }: PicturePart) {
  const { count } = geometry.getAttribute('position')
  const places = new Float32Array(count * 4)
  const tag = findPlaceTag({ level, species })
  for (let i = 0; i < count; i++) places[i * 4 + 3] = tag
  geometry.setAttribute('place', new BufferAttribute(places, 4))
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = material.transparent ? 1 : 0
  return mesh
}

function createShrinker(result: Node<'vec4'>) {
  const material = new NodeMaterial()
  material.blending = NoBlending
  material.depthTest = false
  material.depthWrite = false
  material.fragmentNode = result
  return material
}

/** Square roots keep the many dark tones apart in 8 bits; times the cover, so that empty pixels do not count when the picture is read between its pixels */
function gatherColour({ colour, corner }: { colour: Texture; corner: Node<'vec2'> }) {
  return Fn(() => {
    const at = ivec2(screenCoordinate.xy.sub(corner)).mul(fineness).toVar()
    const sum = vec4(0).toVar()
    for (let x = 0; x < fineness; x++) for (let y = 0; y < fineness; y++) sum.addAssign(textureLoad(colour, at.add(ivec2(x, y))))
    const cover = sum.a.div(fineness * fineness)
    return vec4(sum.rgb.div(sum.a.max(1e-4)).max(0).sqrt().mul(cover), cover)
  })()
}

/** Mostly from the middle of each pixel, because the mean of many leaves would be a smooth ball; empty pixels take over from their neighbours. The cover comes with the colour, as only the first texture is cleared to empty */
function gatherInfo({ colour, info, depth, corner }: { colour: Texture; info: Texture; depth: Texture; corner: Node<'vec2'> }) {
  return Fn(() => {
    const at = ivec2(screenCoordinate.xy.sub(corner)).mul(fineness * 2).toVar()
    const sum = vec4(0.5, 0.5, 1, 0.5).mul(1e-4).toVar()
    const weights = float(1e-4).toVar()
    for (let x = -2; x < 6; x++) for (let y = -2; y < 6; y++) {
      const spot = at.add(ivec2(x, y))
      const weight = isWithin({ x, y, from: 1, to: 2 }) ? 1 : isWithin({ x, y, from: 0, to: 3 }) ? 0.05 : 0.002
      sum.addAssign(vec4(textureLoad(info, spot).xyz, textureLoad(depth, spot).r).mul(weight))
      weights.addAssign(textureLoad(colour, spot).a.mul(weight))
    }
    return sum.div(weights)
  })()
}

function isWithin({ x, y, from, to }: Record<'x' | 'y' | 'from' | 'to', number>) {
  return Math.min(x, y) >= from && Math.max(x, y) <= to
}
