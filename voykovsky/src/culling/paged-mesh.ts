import { BufferAttribute, type Material, type TypedArray } from 'three/webgpu'
import { RangedMesh } from './ranged-mesh'
import { RoomList } from './room-list'
import type { MapCell } from './sort-into-cells'
import { TownMesh } from './town-mesh'
import type { CornerList, TownShape } from './town-shape'

/** Where the graphics chip keeps a piece, in corners and indices, and its squares of the map */
interface Piece { corner: number; corners: number; index: number; indices: number; cells: MapCell[]; isShown: boolean }

/** The parts of the renderer by which lists are written past three.js, which would keep a copy of each on the page */
export interface Chip { get(item: object): { buffer?: GPUBuffer; _itemSize?: number; _paddedItemSize?: number }; device: GPUDevice }

/** A town mesh whose pieces come and go while its memory on the graphics chip stays the same: lists of a fixed length are made once, and every piece is written into a free stretch of them */
export class PagedMesh extends TownMesh {
  private readonly pieces = new Map<number, Piece>()
  private readonly lists: { name: string; attribute: BufferAttribute; stride: number }[]
  private readonly indexList: BufferAttribute
  private readonly corners: RoomList
  private readonly indices: RoomList
  private readonly size: { corners: number; indices: number }
  private readonly shadow: RangedMesh | undefined

  /** lists tells the kind of every list of the corners, not their content. shadowLayer draws every piece that is shown into that layer as a shadow only */
  constructor({ name, lists, size, material, hasFar, shadowLayer }: { name: string; lists: Record<string, CornerList>; size: { corners: number; indices: number }; material: Material; hasFar: boolean; shadowLayer: number | undefined }) {
    const empty = Object.fromEntries(Object.entries(lists).map(([key, list]): [string, CornerList] => [key, { ...list, array: list.array.slice(0, 0) }]))
    super({ name, material, shape: { lists: empty, index: new Uint32Array(0), cells: [], nearCount: 0, farCount: 0, hasFar, hasRemote: false, tops: new Float32Array(0) } })
    this.size = size
    this.corners = new RoomList(size.corners)
    this.indices = new RoomList(size.indices)
    const { geometry } = this.drawn
    this.lists = Object.entries(lists).map(([key, { array, itemSize }]) => {
      const attribute = geometry.getAttribute(key)
      if (!(attribute instanceof BufferAttribute)) throw new Error(`${name} has no list ${key}`)
      // three.js asks for the length of the list that the chip has
      Reflect.set(attribute, 'count', size.corners)
      return { name: key, attribute, stride: Math.ceil((itemSize * array.BYTES_PER_ELEMENT) / 4) * 4 }
    })
    const { index } = geometry
    if (!index) throw new Error(`${name} has no index`)
    Reflect.set(index, 'count', size.indices)
    this.indexList = index
    if (shadowLayer === undefined) return
    this.shadow = new RangedMesh(geometry, material)
    Object.assign(this.shadow, { name: 'shadow', frustumCulled: false, matrixAutoUpdate: false, castShadow: true, visible: false })
    this.shadow.layers.set(shadowLayer)
    this.add(this.shadow)
  }

  /** Writes a piece where it fits; it is drawn only after show(). False if there is no room for it */
  write({ chip, key, shape }: { chip: Chip; key: number; shape: TownShape }) {
    const corners = shape.lists.position.array.length / 3
    const indices = shape.index.length
    const corner = this.corners.take(corners)
    if (corner === undefined) return false
    const index = this.indices.take(indices)
    if (index === undefined) {
      this.corners.give({ start: corner, size: corners })
      return false
    }
    const buffers = this.findBuffers(chip)
    for (const { name, stride } of this.lists) {
      const list = shape.lists[name]
      const bytes = padItems({ array: list.array, itemSize: list.itemSize })
      chip.device.queue.writeBuffer(buffers[name], corner * stride, bytes)
    }
    const moved = shape.index.map((value) => value + corner)
    chip.device.queue.writeBuffer(buffers.index, index * 4, moved)
    const cells = shape.cells.map((cell, i) => ({ ...cell, isFirst: i === 0, nearStart: cell.nearStart + index, nearEnd: cell.nearEnd + index, farStart: cell.farStart + index, farEnd: cell.farEnd + index }))
    this.pieces.set(key, { corner, corners, index, indices, cells, isShown: false })
    return true
  }

  show({ key, isShown }: { key: number; isShown: boolean }) {
    const piece = this.pieces.get(key)
    if (!piece || piece.isShown === isShown) return
    piece.isShown = isShown
    this.listPieces()
  }

  drop(key: number) {
    const piece = this.pieces.get(key)
    if (!piece) return
    this.pieces.delete(key)
    this.corners.give({ start: piece.corner, size: piece.corners })
    this.indices.give({ start: piece.index, size: piece.indices })
    if (piece.isShown) this.listPieces()
  }

  /** Neighbours in the index follow each other, which the sorting of ranges counts on */
  private listPieces() {
    const shown = [...this.pieces.values()].filter(({ isShown }) => isShown).sort((a, b) => a.index - b.index)
    this.setCells(shown.flatMap(({ cells }) => cells))
    const { shadow } = this
    if (!shadow) return
    shadow.used = 0
    for (const { cells } of shown) {
      const [first, last] = [cells[0], cells[cells.length - 1]]
      shadow.addRange(first.nearStart, Math.max(...cells.map(({ nearEnd }) => nearEnd), last.nearEnd) - first.nearStart)
    }
    shadow.visible = shown.length > 0
  }

  /** Made with the first piece, as the chip answers late in the start */
  private findBuffers(chip: Chip) {
    const made: Record<string, GPUBuffer> = { index: findBuffer({ chip, attribute: this.indexList, size: this.size.indices * 4, usage: GPUBufferUsage.INDEX }) }
    for (const { name, attribute, stride } of this.lists) made[name] = findBuffer({ chip, attribute, size: this.size.corners * stride, usage: GPUBufferUsage.VERTEX })
    return made
  }
}

/** three.js takes a buffer that is there already as its own */
function findBuffer({ chip, attribute, size, usage }: { chip: Chip; attribute: BufferAttribute; size: number; usage: number }) {
  const known = chip.get(attribute)
  known.buffer ??= chip.device.createBuffer({ label: 'paged houses', size, usage: usage | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST })
  return known.buffer
}

/** The chip wants whole groups of four bytes per corner */
function padItems({ array, itemSize }: { array: TypedArray; itemSize: number }) {
  if ((itemSize * array.BYTES_PER_ELEMENT) % 4 === 0) return new Uint8Array(array.slice().buffer)
  if (array.BYTES_PER_ELEMENT !== 1) throw new Error('Only lists of single bytes are padded')
  const count = array.length / itemSize
  const wide = Math.ceil(itemSize / 4) * 4
  const padded = new Uint8Array(count * wide)
  for (let i = 0; i < count; i++) for (let part = 0; part < itemSize; part++) padded[i * wide + part] = array[i * itemSize + part]
  return padded
}
