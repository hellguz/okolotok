import { BufferAttribute, BufferGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Vector3, Vector4, type NodeMaterial, type WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import { createFarTreeMaterials, type FarTreePictures } from '../materials/create-far-tree-materials'
import { farTreeReach } from './far-tree-reach'
import { farTreesReady, tilting } from './find-picture-share'
import { measureTreeOutline, outlineRows } from './measure-tree-outline'
import type { TreePart } from './pack-tree-part'
import type { Tree } from './plan-forest'
import { pad, planPictureAtlas, type PictureCell } from './plan-picture-atlas'
import { TreePainter } from './tree-painter'
import { uploadStart } from './upload-start'

/** One part of a tree and the material that draws it into the picture */
export interface PictureSource { shape: TreePart; material: NodeMaterial }

/** What the pictures of one tree shape are drawn from; without parts it keeps its real trees. crown is the height of the crown's middle in metres */
export interface FarTreeShape { species: number; crown: number; glow: Vector3; isBare: boolean; parts: PictureSource[] }

interface Shown { tree: Tree; shape: number }

/** Metres that the camera may move before trees are sorted again */
const spare = 2
/** Share by which pictures come in with each frame once they are drawn */
const coming = 1 / 30

/** Distant trees as pictures of themselves, drawn from the real ones when the page opens and whenever they change */
export class FarTrees {
  readonly group = new Group()
  /** True when the trees have to be sorted again, because pictures have come or gone */
  hasChanged = false
  private painter: TreePainter
  private shapes: FarTreeShape[] = []
  private cells: PictureCell[] = []
  private waiting: number[] = []
  private pictures: FarTreePictures
  private leafy: CardMesh
  private bare: CardMesh

  /** capacity is the number of all trees */
  constructor({ renderer, shapes, species, capacity }: { renderer: WebGPURenderer; shapes: number; species: number; capacity: number }) {
    const { directions, texel } = config.farTrees
    this.painter = new TreePainter({ renderer, directions, texel })
    this.pictures = {
      colours: this.painter.colours.texture,
      infos: this.painter.infos.texture,
      cells: Array.from({ length: shapes }, () => new Vector4(0, 0, 8, 8)),
      sizes: Array.from({ length: shapes }, () => new Vector4()),
      widths: new Array<number>(shapes * outlineRows).fill(0),
      glows: Array.from({ length: species }, () => new Vector3()),
    }
    const { leafy, bare } = createFarTreeMaterials(this.pictures)
    this.leafy = new CardMesh({ material: leafy, capacity })
    this.bare = new CardMesh({ material: bare, capacity })
    // after all real leaves, and before twigs, which are nearer
    this.leafy.mesh.renderOrder = 3
    this.bare.mesh.renderOrder = 9
    this.group.add(this.leafy.mesh, this.bare.mesh)
  }

  /** Lets go of the pictures; the cards go with the group they are in */
  dispose() {
    this.painter.dispose()
  }

  /** False while pictures are being drawn or come in */
  get isSettled() {
    return this.waiting.length === 0 && this.shapes.every(({ parts, species }) => parts.length === 0 || farTreesReady.array[species] === 1)
  }

  /** Other trees than before: real ones stand in until all pictures are drawn */
  show(shapes: FarTreeShape[]) {
    const { directions, texel } = config.farTrees
    const { pictures } = this
    this.shapes = shapes
    farTreesReady.array.fill(0)
    this.hasChanged = true
    const outlines = shapes.map(({ parts }) => (parts.length > 0 ? measureTreeOutline(parts.map(({ shape }) => shape)) : { top: 0, widths: new Array<number>(outlineRows).fill(0) }))
    const sizes = outlines.map(({ top, widths }) => ({ width: (Math.max(...widths) * 2) / texel + pad * 2, height: top / texel + pad * 2 }))
    const { cells, width, height } = planPictureAtlas({ sizes, directions })
    this.cells = cells
    this.painter.resize({ width, height })
    shapes.forEach(({ species, crown, glow }, i) => {
      const { top, widths } = outlines[i]
      const { x, y, width: across, height: tall } = cells[i]
      pictures.cells[i].set(x, y, across, tall)
      pictures.sizes[i].set(top, species, crown, 0)
      pictures.widths.splice(i * outlineRows, outlineRows, ...widths)
      pictures.glows[species].copy(glow)
    })
    this.redraw()
  }

  /** The same trees in another state, such as under snow; the old pictures stay until the new ones are there */
  redraw() {
    this.waiting = this.shapes.flatMap(({ parts }, i) => (parts.length > 0 ? [i] : []))
  }

  /** The share of the work that one frame can take: the pictures of one shape */
  work() {
    const next = this.waiting.shift()
    if (next === undefined) return this.comeIn()
    const { parts, isBare, species: own } = this.shapes[next]
    // materials of leaves know their species and are only told the detail level
    const species = isBare ? own : 0
    const isLast = this.waiting.length === 0
    this.painter.paint({ parts: parts.map(({ shape, material }) => ({ geometry: createPlainGeometry(shape), material, species })), cell: this.cells[next], isLast })
    if (isLast) this.painter.rest()
  }

  start() {
    this.hasChanged = false
    this.leafy.trees.length = 0
    this.bare.trees.length = 0
  }

  /** Shows the picture of a tree where it is far enough; true when the real one is no longer needed */
  add({ tree, shape, eye }: { tree: Tree; shape: number; eye: Vector3 }) {
    const { species, isBare, parts } = this.shapes[shape] ?? { species: 0, isBare: false, parts: [] }
    const ready = farTreesReady.array[species]
    const { start, end } = farTreeReach()
    if (parts.length === 0 || ready === 0 || tree.distance < start - spare) return false
    const steep = Math.max(Math.abs(eye.y - tree.position.y) - spare, 0) / tree.distance
    if (steep > config.farTrees.steepest) return false
    const list = isBare ? this.bare : this.leafy
    list.trees.push({ tree, shape })
    return ready === 1 && tree.distance > end + spare && (Math.abs(eye.y - tree.position.y) + spare) / tree.distance < config.farTrees.steepest - tilting
  }

  finish() {
    this.leafy.trees.sort((a, b) => a.tree.distance - b.tree.distance)
    this.bare.trees.sort((a, b) => b.tree.distance - a.tree.distance)
    this.leafy.pack()
    this.bare.pack()
  }

  private comeIn() {
    const { array } = farTreesReady
    for (const species of new Set(this.shapes.flatMap(({ parts, species }) => (parts.length > 0 ? [species] : [])))) {
      if (array[species] === 1) continue
      this.hasChanged ||= array[species] === 0 || array[species] + coming >= 1
      array[species] = Math.min(array[species] + coming, 1)
    }
  }
}

/** The cards of many trees in one draw */
class CardMesh {
  readonly mesh: Mesh
  readonly trees: Shown[] = []
  private geometry = createCard()
  private places: InstancedBufferAttribute
  private forms: InstancedBufferAttribute
  private looks: InstancedBufferAttribute

  constructor({ material, capacity }: { material: NodeMaterial; capacity: number }) {
    const [places, forms, looks] = Array.from({ length: 3 }, () => new InstancedBufferAttribute(new Float32Array(capacity * 4), 4))
    Object.entries({ place: places, form: forms, look: looks }).forEach(([name, list]) => this.geometry.setAttribute(name, list))
    this.places = places
    this.forms = forms
    this.looks = looks
    this.mesh = new Mesh(this.geometry, material)
    Object.assign(this.mesh, { name: 'far-trees', frustumCulled: false, matrixAutoUpdate: false, receiveShadow: true, visible: false })
  }

  pack() {
    const { trees, places, forms, looks } = this
    trees.forEach(({ tree: { position, matrix: { elements: e }, colour }, shape }, i) => {
      places.setXYZW(i, position.x, position.y, position.z, shape)
      forms.setXYZW(i, Math.hypot(e[0], e[2]), e[5], Math.atan2(-e[2], e[0]), e[4] / e[5])
      looks.setXYZW(i, colour.r, colour.g, colour.b, e[6] / e[5])
    })
    this.geometry.instanceCount = trees.length
    this.mesh.visible = trees.length > 0
    if (trees.length > 0) for (const list of [places, forms, looks]) uploadStart(list, trees.length * 4)
  }
}

/** Corners on both sides of each row, x from -1 to 1 and y the row */
function createCard() {
  const rows = Array.from({ length: outlineRows }, (_, row) => row)
  const card = new InstancedBufferGeometry()
  card.setAttribute('position', new BufferAttribute(new Float32Array(rows.flatMap((row) => [-1, row, 0, 1, row, 0])), 3))
  card.setIndex(rows.slice(1).flatMap((row) => [row * 2 - 2, row * 2 - 1, row * 2, row * 2, row * 2 - 1, row * 2 + 1]))
  return card
}

function createPlainGeometry({ position, normal, uv, color, index }: TreePart) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('normal', new BufferAttribute(normal, 4, true))
  if (uv) geometry.setAttribute('uv', new BufferAttribute(uv, 2))
  geometry.setAttribute('color', new BufferAttribute(color, 4, true))
  geometry.setIndex(new BufferAttribute(index, 1))
  return geometry
}
