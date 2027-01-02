import { BufferAttribute, BufferGeometry, Color, IndirectStorageBufferAttribute, InstancedBufferAttribute, InstancedMesh, Matrix4, Sphere, Vector3, type Material } from 'three/webgpu'
import { config } from '../config'
import { dropSentCopies } from '../culling/drop-sent-copies'
import type { TreePart } from './pack-tree-part'
import { findPlaceTag } from './find-place-tag'
import { releaseShape } from './release-shape'
import type { Tree } from './plan-forest'
import { uploadStart } from './upload-start'
import type { Steps } from '../weather/steps'

/** One tree shape in one detail level, of the species with that number where several share a mesh: where its leaves and the snow on them begin in the index, which part of the index is drawn, and the trees that show it, of which only the first count are in use. Slots with the same shape share its corners; each then owns the indices from first to end. band is the number of its distances where that is not the level, and step the indices of one leaf card */
export interface Slot { shape: TreePart; level: number; species: number; firstLeaf: number; firstCushion: number; start: number; length: number; trees: Tree[]; count: number; first?: number; end?: number; band?: number; step?: number }

/** Index count, instance count, first index, first vertex and first instance of one draw */
const drawSize = 5
/** Largest whole number of a packed place, and of a packed place in a picture */
const [mostPlace, mostPicturePlace] = [32767, 65535]
/** Draws after which a list that no material reads is left alone */
const mostLooks = 2000
/** Corners that are packed before the next pause */
const portion = 16384

/** The shapes of all slots in one geometry, where each of them begins in it, and the metres that the largest packed number stands for (1 where corners are not packed) */
export interface Joined { geometry: BufferGeometry; shapes: TreePart[]; firsts: Map<TreePart, { index: number; vertex: number }>; reach: number }

/** Many tree shapes and detail levels in one mesh, so that three handles a single object: all shapes lie in one geometry, all trees in one list, and an indirect buffer says which trees show which shape */
export class SharedMesh {
  readonly mesh: InstancedMesh
  /** The same trees with a material that only finds their depth */
  readonly depthMesh: InstancedMesh | undefined
  /** Whether the loads of snow are drawn, from the next pack on */
  hasSnow = false
  private slots: Slot[]
  private firstIndices: number[] = []
  private firstVertices: number[] = []
  /** Where each tree stands, and its species and detail level as one number */
  private places: InstancedBufferAttribute
  private draws: IndirectStorageBufferAttribute
  /** Byte offsets of the draws that show any trees */
  private used: number[] = []
  /** Metres that the largest packed number stands for; 1 where corners are not packed */
  private reach = 1
  private stretch = new Vector3(1, 1, 1)
  private grown = new Matrix4()
  /** Joined lists that the page still holds, and how often it was looked whether the chip has them */
  private copies: BufferAttribute[]
  private looks = 0

  /** capacity is the most trees in all slots together, which are drawn in the order of the list: nearer levels of solid things should come first, as they hide the farther ones. joined is what joinInSteps made of the same slots. The shapes lose their own lists once they are joined, as nothing reads them again; those of the level keptLevel keep them, for the pictures of far trees */
  constructor({ slots, joined: { geometry, shapes, firsts, reach }, material, depthMaterial, capacity, keptLevel }: { slots: Slot[]; joined: Joined; material: Material; depthMaterial?: Material; capacity: number; keptLevel?: number }) {
    this.slots = slots
    for (const { shape } of slots) {
      this.firstIndices.push(firsts.get(shape)?.index ?? 0)
      this.firstVertices.push(firsts.get(shape)?.vertex ?? 0)
    }
    this.reach = reach
    this.stretch.setScalar(this.reach)
    const kept = new Set(slots.flatMap(({ shape, level }) => (level === keptLevel ? [shape] : [])))
    for (const shape of shapes) if (!kept.has(shape)) releaseShape(shape)
    this.places = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4)
    geometry.setAttribute('place', this.places)
    this.draws = new IndirectStorageBufferAttribute(new Uint32Array(slots.length * drawSize), drawSize)
    geometry.setIndirect(this.draws, this.used)
    this.mesh = new InstancedMesh(geometry, material, capacity)
    this.mesh.setColorAt(0, new Color(1, 1, 1))
    // trees are chosen one by one before they get here
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    this.depthMesh = depthMaterial && shareTrees({ mesh: this.mesh, material: depthMaterial })
    this.copies = [geometry.getIndex(), ...['position', 'normal', 'uv', 'color'].map((name) => geometry.getAttribute(name))].flatMap((attribute) => (attribute instanceof BufferAttribute ? [attribute] : []))
    this.mesh.onAfterRender = (renderer) => this.dropCopies(renderer)
  }

  /** The joined corners are only read by the graphics chip, and each shape keeps its own for the pictures of far trees, so the page lets go of the joined ones once the chip has them: after a draw, or when the forest asks, as the chip also gets the meshes that were only prepared and not drawn yet. The view with lines asks the chip for the triangles, see view-modes/line-indices.ts */
  dropCopies(renderer: object) {
    if (this.copies.length === 0) return
    this.copies = dropSentCopies({ renderer, copies: this.copies })
    if (this.copies.length === 0 || ++this.looks >= mostLooks) this.mesh.onAfterRender = doNothing
  }

  /** Hand the trees that are now in the slots over to the graphics chip */
  pack() {
    const { array } = this.draws
    let total = 0
    this.used.length = 0
    this.slots.forEach(({ trees, level, band = level, species, count, start, length: whole, firstCushion }, i) => {
      const length = this.hasSnow ? whole : Math.min(whole, Math.max(firstCushion - start, 0))
      if (count === 0 || length === 0) return
      array.set([length, count, this.firstIndices[i] + start, this.firstVertices[i], total], i * drawSize)
      this.used.push(i * drawSize * Uint32Array.BYTES_PER_ELEMENT)
      const tag = findPlaceTag({ level: band, species })
      for (let k = 0; k < count; k++) this.setTree({ tree: trees[k], tag, index: total + k })
      total += count
    })
    this.mesh.count = total
    this.mesh.visible = total > 0
    if (this.depthMesh) Object.assign(this.depthMesh, { count: total, visible: total > 0 })
    if (total === 0) return
    this.draws.needsUpdate = true
    uploadStart(this.places, total * 4)
    uploadStart(this.mesh.instanceMatrix, total * 16)
    if (this.mesh.instanceColor) uploadStart(this.mesh.instanceColor, total * 3)
  }

  private setTree({ tree: { matrix, colour, position }, tag, index }: { tree: Tree; tag: number; index: number }) {
    // packed corners are shares of the reach, and the tree makes them metres again
    this.mesh.setMatrixAt(index, this.reach === 1 ? matrix : this.grown.copy(matrix).scale(this.stretch))
    this.mesh.setColorAt(index, colour)
    this.places.setXYZW(index, position.x, position.y, position.z, tag)
  }
}

/** Joins the shapes of the slots for a shared mesh, with a pause after every portion, as the corners of a species with many variants take a tenth of a second. isPacked keeps places of corners as 16-bit numbers, to about a millimetre, and places in the picture likewise, 20 instead of 28 bytes per corner: only for leaf cards, whose pictures do not repeat */
export function* joinInSteps({ slots, isPacked = false }: { slots: Slot[]; isPacked?: boolean }): Steps<Joined> {
  let [vertices, indices] = [0, 0]
  const shapes = [...new Set(slots.map(({ shape }) => shape))]
  const firsts = new Map<TreePart, { index: number; vertex: number }>()
  const [low, high] = [new Vector3(0, 0, 0), new Vector3(0, 0, 0)]
  for (const shape of shapes) {
    firsts.set(shape, { index: indices, vertex: vertices })
    if (vertices === 0 && shape.position.length > 0) high.copy(low.fromArray(shape.position))
    vertices += shape.position.length / 3
    indices += shape.index.length
    widen({ position: shape.position, low, high })
    yield
  }
  const farthest = Math.max(-low.x, -low.y, -low.z, high.x, high.y, high.z, 0.001)
  const reach = isPacked ? farthest : 1
  const geometry = yield* joinShapes({ shapes, vertices, indices, reach: isPacked ? reach : undefined })
  // three would measure every corner for the order of drawing in the picture in which the mesh is first prepared
  geometry.boundingSphere = new Sphere(low.clone().add(high).divideScalar(2 * reach), low.distanceTo(high) / (2 * reach))
  return { geometry, shapes, firsts, reach }
}

/** The same in one go */
export function joinAtOnce(input: { slots: Slot[]; isPacked?: boolean }) {
  const steps = joinInSteps(input)
  for (;;) {
    const step = steps.next()
    if (step.done) return step.value
  }
}

function doNothing() {}

/** Makes the box between low and high hold all the places */
function widen({ position, low, high }: { position: Float32Array; low: Vector3; high: Vector3 }) {
  let [left, bottom, back, right, top, front] = [low.x, low.y, low.z, high.x, high.y, high.z]
  for (let i = 0; i < position.length; i += 3) {
    const [x, y, z] = [position[i], position[i + 1], position[i + 2]]
    if (x < left) left = x
    if (x > right) right = x
    if (y < bottom) bottom = y
    if (y > top) top = y
    if (z < back) back = z
    if (z > front) front = z
  }
  low.set(left, bottom, back)
  high.set(right, top, front)
}

/** Another mesh that shows the same trees from the same buffers */
function shareTrees({ mesh, material }: { mesh: InstancedMesh; material: Material }) {
  const twin = new InstancedMesh(mesh.geometry, material, 1)
  twin.instanceMatrix = mesh.instanceMatrix
  // a pass that writes no colour needs none
  twin.instanceColor = config.treeCost.leafDepthBare ? null : mesh.instanceColor
  twin.frustumCulled = false
  twin.visible = false
  return twin
}

/** The indices of each shape keep counting from its own first vertex; with a reach, places are packed as shares of it */
function* joinShapes({ shapes, vertices, indices, reach }: { shapes: TreePart[]; vertices: number; indices: number; reach: number | undefined }): Steps<BufferGeometry> {
  const position = reach ? new Int16Array(vertices * 4) : new Float32Array(vertices * 3)
  const normal = new Int8Array(vertices * 4)
  // ribbons of twigs have none, and they are most of what a leafless tree is made of
  const hasPicture = shapes.some((shape) => shape.uv)
  const uv = !hasPicture ? undefined : reach ? new Uint16Array(vertices * 2) : new Float32Array(vertices * 2)
  const color = new Uint8Array(vertices * 4)
  const index = shapes.some((shape) => shape.index instanceof Uint32Array) ? new Uint32Array(indices) : new Uint16Array(indices)
  let [vertex, corner] = [0, 0]
  for (const shape of shapes) {
    const count = shape.position.length / 3
    for (let from = 0; reach && from < count; from += portion) {
      packPlaces({ shape, reach, position, uv, vertex, from, to: Math.min(from + portion, count) })
      yield
    }
    if (!reach) position.set(shape.position, vertex * 3)
    normal.set(shape.normal, vertex * 4)
    if (shape.uv && !reach) uv?.set(shape.uv, vertex * 2)
    color.set(shape.color, vertex * 4)
    index.set(shape.index, corner)
    vertex += count
    corner += shape.index.length
    yield
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', reach ? new BufferAttribute(position, 4, true) : new BufferAttribute(position, 3))
  geometry.setAttribute('normal', new BufferAttribute(normal, 4, true))
  if (uv) geometry.setAttribute('uv', new BufferAttribute(uv, 2, reach !== undefined))
  geometry.setAttribute('color', new BufferAttribute(color, 4, true))
  geometry.setIndex(new BufferAttribute(index, 1))
  return geometry
}

/** Writes the corners from..to of a shape, which begins at the given vertex. Places in the picture outside 0 to 1 end at its edge, as the pictures of leaves do too */
function packPlaces({ shape, reach, position, uv, vertex, from, to }: { shape: TreePart; reach: number; position: Int16Array | Float32Array; uv: Uint16Array | Float32Array | undefined; vertex: number; from: number; to: number }) {
  for (let i = from; i < to; i++) {
    for (let axis = 0; axis < 3; axis++) position[(vertex + i) * 4 + axis] = Math.round((shape.position[i * 3 + axis] / reach) * mostPlace)
    if (!shape.uv || !uv) continue
    for (let axis = 0; axis < 2; axis++) uv[(vertex + i) * 2 + axis] = Math.round(Math.min(Math.max(shape.uv[i * 2 + axis], 0), 1) * mostPicturePlace)
  }
}
