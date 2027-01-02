import { BufferAttribute, BufferGeometry, Group, Mesh, Sphere, Vector3, type Material } from 'three/webgpu'
import { config } from '../config'
import { dropSentCopies } from './drop-sent-copies'
import { createAttribute } from './packed-attribute'
import { RangedMesh } from './ranged-mesh'
import type { Sight } from './sight'
import type { MapCell } from './sort-into-cells'
import { createTownShape, type TownShape, type Triangles } from './town-shape'

export type { Triangles } from './town-shape'

/** Part of the index that is drawn in one go, and the cell of it that is closest to the eye; isApart tells that what lies before it must not be drawn */
class Range {
  start = 0
  end = 0
  nearest: MapCell | undefined = undefined
  distance = 0
  isApart = false
}

/** What all meshes of one material share */
interface Shape { attributes: Record<string, BufferAttribute>; index: BufferAttribute; material: Material; renderOrder: number }

/** Shadow-only layers of src/rendering/cached-shadow-node.ts that show the full version of everything, and the one without fine parts */
export interface ShadowLayers { near: number[]; far: number[] }

/** Around the walker, and the map of the whole area */
export const usualShadows: ShadowLayers = { near: [1], far: [3] }
/** Shadows are drawn in squares of 8 by 8 cells, which follow each other in the index */
const cellsPerBlock = 64
/** Draws after which a list that no material reads is left alone */
const mostLooks = 2000

type Version = 'near' | 'far' | 'remote'
const versions: Version[] = ['near', 'far', 'remote']

/**
 * Everything of one material in the whole town, in one shape. Only the cells that can be seen are drawn, as a few
 * ranges, because every draw command costs more than some thousand triangles too many. All ranges are parts of one mesh,
 * as three.js works far longer on a mesh than the chip on a draw command. Shadows come from meshes of their own.
 */
export class TownMesh extends Group {
  /** The corners of all narrow level tops, twelve numbers each, for the snow on them, until it has read them */
  tops: Float32Array
  private cells: MapCell[]
  /** For every cell the version of the sight it was last looked at with, and the answer */
  private asked: Int32Array
  private isHidden: Uint8Array
  /** For every cell its distance from the eye in this frame, or less than 0 if it is out of sight; the same for all its versions */
  private distances: Float32Array
  /** Cells whose place a better version takes, see paged-mesh.ts */
  private readonly covered = new Set<MapCell>()
  protected readonly drawn: RangedMesh
  private readonly ranges: Range[] = []
  /** Ranges of earlier frames, to be used again */
  private readonly spare: Range[] = []
  private readonly hasFar: boolean
  private readonly hasRemote: boolean
  /** True while a cell in view was passed that shows its other version; both at once would cover each other */
  private hasPassedOther = false
  /** The look of the sight and the distances of the versions that the shown ranges were sorted for */
  private sortedFor = { look: -1, fineDistance: 0, remoteDistance: 0 }
  /** Lists of numbers that the page still holds although only the graphics chip reads them, and how often it was looked whether the chip has them */
  private copies: BufferAttribute[]
  private looks = 0

  /** hasFar draws the version without fine parts beyond config.buildings.fineDistance, and hasRemote the lightest one beyond remoteDistance; without shadows nothing is cast. hasFineNormals is for surfaces that lie nearly level and mirror. A shape that a worker has sorted already comes instead of the builder and of these three */
  constructor({ name, builder, shape, material, renderOrder = 0, shadows, hasFar = false, hasRemote = false, hasFineNormals = false }: { name: string; builder?: Triangles; shape?: TownShape; material: Material; renderOrder?: number; shadows?: ShadowLayers; hasFar?: boolean; hasRemote?: boolean; hasFineNormals?: boolean }) {
    super()
    this.name = name
    const sorted = shape ?? (builder && createTownShape({ builder, hasFar, hasRemote, hasFineNormals }))
    if (!sorted) throw new Error(`The mesh ${name} has neither a builder nor a shape`)
    const { lists, index, cells } = sorted
    this.tops = sorted.tops
    this.hasFar = sorted.hasFar
    this.hasRemote = sorted.hasRemote
    const attributes = Object.fromEntries(Object.entries(lists).map(([key, list]) => [key, createAttribute(list)]))
    this.cells = cells
    this.asked = new Int32Array(cells.length).fill(-1)
    this.isHidden = new Uint8Array(cells.length)
    this.distances = new Float32Array(cells.length)
    const parts = { attributes, index: new BufferAttribute(index, 1), material, renderOrder }
    this.copies = [...Object.values(attributes), parts.index]
    this.drawn = createDrawn({ name, shape: parts })
    this.drawn.onAfterRender = (renderer) => this.dropCopies(renderer)
    this.add(this.drawn)
    if (shadows) this.add(...this.createShadows({ shape: parts, shadows }))
  }

  /** Leaves out the cell with this key, or shows it again */
  cover({ key, isCovered }: { key: number; isCovered: boolean }) {
    const cell = this.cells.find((cell) => cell.key === key)
    if (!cell) return
    if (isCovered) this.covered.add(cell)
    else this.covered.delete(cell)
    this.sortedFor.look = -1
  }

  /** Other cells from now on, in the order of their triangles */
  protected setCells(cells: MapCell[]) {
    this.cells = cells
    this.asked = new Int32Array(cells.length).fill(-1)
    this.isHidden = new Uint8Array(cells.length)
    this.distances = new Float32Array(cells.length)
    this.sortedFor.look = -1
  }

  /** Call every frame before drawing, after the sight itself */
  update(sight: Sight) {
    const { fineDistance, remoteDistance } = config.buildings
    const { sortedFor } = this
    if (config.culling.skipsStill && sortedFor.look === sight.look && sortedFor.fineDistance === fineDistance && sortedFor.remoteDistance === remoteDistance) return
    Object.assign(sortedFor, { look: sight.look, fineDistance, remoteDistance })
    const { drawn, ranges, spare } = this
    this.lookAtCells(sight)
    drawn.used = 0
    let closest: MapCell | undefined
    let least = Infinity
    for (const version of versions) {
      if ((version === 'far' && !this.hasFar) || (version === 'remote' && !this.hasRemote)) continue
      this.findRanges(version)
      for (const range of ranges) {
        drawn.addRange(range.start, range.end - range.start)
        spare.push(range)
        if (range.distance >= least) continue
        least = range.distance
        closest = range.nearest
      }
    }
    ranges.length = 0
    drawn.visible = drawn.used > 0
    // three.js draws from near to far by these middles
    if (closest) drawn.geometry.boundingSphere?.center.set((closest.west + closest.east) / 2, (closest.bottom + closest.top) / 2, (closest.north + closest.south) / 2)
  }

  private lookAtCells(sight: Sight) {
    const { cells, asked, isHidden, distances } = this
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i]
      distances[i] = -1
      if (!sight.framesCell(cell)) continue
      if (asked[i] !== sight.version) {
        asked[i] = sight.version
        isHidden[i] = Number(sight.hidesCell(cell))
      }
      if (!isHidden[i]) distances[i] = sight.distanceToCell(cell)
    }
  }

  /** The corners are only read by the graphics chip, so the page lets go of its copies once they are there: the cells know their boxes, and the shape has told what shadows and snow need of it. The view with lines asks the chip for the triangles, see view-modes/line-indices.ts */
  private dropCopies(renderer: object) {
    this.copies = dropSentCopies({ renderer, copies: this.copies })
    // what no material has asked for by now stays, in case a later one does
    if (this.copies.length === 0 || ++this.looks >= mostLooks) this.drawn.onAfterRender = doNothing
  }

  /** Finds the ranges of one version of all visible cells */
  private findRanges(version: Version) {
    const { ranges, cells } = this
    ranges.length = 0
    this.hasPassedOther = false
    for (let i = 0; i < cells.length; i++) this.addCell(i, version)
    let most = config.culling.mostRanges
    for (const { isApart } of ranges) if (isApart) most++
    while (ranges.length > most) this.spare.push(closeSmallestGap(ranges))
  }

  private addCell(i: number, version: Version) {
    const cell = this.cells[i]
    // what lies between two pieces may be left over from an older one
    if (cell.isFirst) this.hasPassedOther = true
    const distance = this.distances[i]
    if (distance < 0) return
    // plain numbers and no lists or objects from here on: this runs for every cell in every frame of walking
    const start = version === 'remote' ? cell.remoteStart : version === 'far' ? cell.farStart : cell.nearStart
    const end = version === 'remote' ? cell.remoteEnd : version === 'far' ? cell.farEnd : cell.nearEnd
    if (start === end) return
    if (this.pickVersion(distance) !== version || this.covered.has(cell)) {
      this.hasPassedOther = true
      return
    }
    const isApart = this.hasPassedOther
    this.hasPassedOther = false
    const last = this.ranges.at(-1)
    const range = this.spare.pop() ?? new Range()
    range.start = start
    range.end = end
    range.nearest = cell
    range.distance = distance
    range.isApart = isApart
    if (!last || isApart || start - last.end > config.culling.widestGap * 3) return void this.ranges.push(range)
    joinRanges(last, range)
    this.spare.push(range)
  }

  private pickVersion(distance: number): Version {
    if (this.hasRemote && distance >= config.buildings.remoteDistance) return 'remote'
    return this.hasFar && distance >= config.buildings.fineDistance ? 'far' : 'near'
  }

  private createShadows({ shape, shadows }: { shape: Shape; shadows: ShadowLayers }) {
    const blocks = new Set(this.cells.map(({ key }) => Math.floor(key / cellsPerBlock)))
    return [...blocks].flatMap((block) => {
      const cells = this.cells.filter(({ key }) => Math.floor(key / cellsPerBlock) === block)
      const near = cells.filter(({ nearStart, nearEnd }) => nearEnd > nearStart)
      const far = cells.filter(({ farStart, farEnd }) => farEnd > farStart)
      return [
        ...(near.length ? [createShadow({ shape, cells, start: near[0].nearStart, end: near[near.length - 1].nearEnd, on: this.hasFar ? shadows.near : [...shadows.near, ...shadows.far] })] : []),
        ...(far.length && shadows.far.length ? [createShadow({ shape, cells, start: far[0].farStart, end: far[far.length - 1].farEnd, on: shadows.far })] : []),
      ]
    })
  }
}

function doNothing() {}

function joinRanges(range: Range, { end, nearest, distance }: Range) {
  range.end = end
  if (distance >= range.distance) return
  range.nearest = nearest
  range.distance = distance
}

/** Draws what lies between two ranges too, which costs less than a further draw command */
function closeSmallestGap(ranges: Range[]) {
  let [best, smallest] = [0, Infinity]
  for (let i = 1; i < ranges.length; i++) {
    const gap = ranges[i].start - ranges[i - 1].end
    if (ranges[i].isApart || gap >= smallest) continue
    best = i
    smallest = gap
  }
  joinRanges(ranges[best - 1], ranges[best])
  return ranges.splice(best, 1)[0]
}

/** The mesh of everything that is in view; it starts with nothing to draw */
function createDrawn({ name, shape: { attributes, index, material, renderOrder } }: { name: string; shape: Shape }) {
  const geometry = new BufferGeometry()
  for (const [key, attribute] of Object.entries(attributes)) geometry.setAttribute(key, attribute)
  geometry.setIndex(index)
  geometry.boundingSphere = new Sphere()
  const mesh = new RangedMesh(geometry, material)
  mesh.name = name
  mesh.renderOrder = renderOrder
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  mesh.matrixAutoUpdate = false
  mesh.visible = false
  return mesh
}

function createShadow({ shape, cells, start, end, on }: { shape: Shape; cells: MapCell[]; start: number; end: number; on: number[] }) {
  const mesh = createMesh({ name: 'shadow', shape, start, end })
  const low = new Vector3(Math.min(...cells.map(({ west }) => west)), Math.min(...cells.map(({ bottom }) => bottom)), Math.min(...cells.map(({ north }) => north)))
  const high = new Vector3(Math.max(...cells.map(({ east }) => east)), Math.max(...cells.map(({ top }) => top)), Math.max(...cells.map(({ south }) => south)))
  mesh.geometry.boundingSphere?.set(low.clone().add(high).divideScalar(2), low.distanceTo(high) / 2)
  mesh.frustumCulled = true
  mesh.castShadow = true
  mesh.layers.disableAll()
  for (const layer of on) mesh.layers.enable(layer)
  return mesh
}

/** Meshes share the corners and the index and only differ in the range they draw */
function createMesh({ name, shape: { attributes, index, material, renderOrder }, start, end }: { name: string; shape: Shape; start: number; end: number }) {
  const geometry = new BufferGeometry()
  for (const [key, attribute] of Object.entries(attributes)) geometry.setAttribute(key, attribute)
  geometry.setIndex(index)
  geometry.setDrawRange(start, end - start)
  geometry.boundingSphere = new Sphere()
  const mesh = new Mesh(geometry, material)
  mesh.name = name
  mesh.renderOrder = renderOrder
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  mesh.matrixAutoUpdate = false
  return mesh
}
