import type { Material } from 'three/webgpu'
import { config } from '../config'
import { PagedMesh, type Chip } from '../culling/paged-mesh'
import type { Box } from '../culling/sort-into-cells'
import type { TownMesh } from '../culling/town-mesh'
import type { TownShape } from '../culling/town-shape'
import { siteFiles } from '../storage/site-files'
import { nextTurn } from '../weather/next-turn'
import type { CookedHouses, HouseTile } from './house-tiles'
import { shadowless } from './shadowless-layers'

/** Layer of the shadows around the walker, as in create-buildings.ts */
const closeLayer = 4
/** Metres that the walker goes until the tiles are looked through again */
const step = 3
/** Metres by which the reach shrinks until the houses fit into their memory */
const shorter = 5

/** isHere: the chip has it. isShown: it stands in for the light houses */
interface Page extends HouseTile { isHere: boolean; isShown: boolean; isRefused: boolean; distance: number }

/** Full houses on their way from the worker to the chip, one layer per frame */
interface Arrival { tile: number; layers: { name: string; shape: TownShape }[]; written: number }

interface Place { x: number; z: number }

/** The houses that the build has ready and the worker that builds full ones, or undefined where the build has none */
export async function loadHousePages(): Promise<{ cooked: CookedHouses; worker: Worker } | undefined> {
  const response = await siteFiles.load('data/houses.bin').catch(() => undefined)
  if (!response?.ok) return undefined
  const file = await response.arrayBuffer()
  const worker = new Worker(new URL('../background/house-worker.ts', import.meta.url), { type: 'module' })
  const cooked = await new Promise<CookedHouses | undefined>((resolve) => {
    // without the worker the page builds all houses itself, as before
    worker.onerror = () => resolve(undefined)
    worker.onmessage = ({ data }) => resolve(data.cooked)
    worker.postMessage({ kind: 'unpack', file, settings: config, base: document.baseURI }, { transfer: [file] })
  })
  return cooked && { cooked, worker }
}

/** Draws the full houses around the visitor over the light ones of the whole place. Their memory on the chip is fixed from the start, however far somebody walks: tiles that are farther away make room for nearer ones */
export class HousePages {
  readonly meshes: PagedMesh[]
  /** Called when other houses throw shadows than before */
  onChanged = () => {}
  private readonly pages: Page[]
  private readonly names: string[]
  private readonly worker: Worker
  private readonly light: TownMesh[]
  /** Metres from the visitor within which the memory holds all houses */
  private readonly reach: number
  private readonly lookedFrom = { x: Infinity, z: Infinity, reach: 0 }
  private isBuilding = false
  private arrival: Arrival | undefined
  private problem: string | undefined

  constructor({ cooked: { paged, tiles, shapes }, worker, light, materials }: { cooked: CookedHouses; worker: Worker; light: TownMesh[]; materials: Record<string, Material> }) {
    this.worker = worker
    this.names = paged
    this.light = light.filter(({ name }) => paged.includes(name))
    this.pages = tiles.map((tile) => ({ ...tile, isHere: false, isShown: false, isRefused: false, distance: Infinity }))
    const kept = shapes.layers.filter(({ name }) => paged.includes(name))
    const strides = new Map(kept.map(({ name, shape }) => [name, countStride(shape)]))
    const { reach, sizes } = findReach({ tiles, strides })
    this.reach = reach
    this.meshes = kept.map(({ name, shape }) => new PagedMesh({ name, lists: shape.lists, size: sizes[name], material: materials[name], hasFar: tiles.some((tile) => tile.sizes[name]?.hasFar), shadowLayer: shadowless.has(name) ? undefined : closeLayer }))
    worker.onmessage = ({ data }) => this.take(data)
    worker.onerror = ({ message }) => this.take({ error: message })
  }

  /** Call every frame; does a small piece of the work */
  update({ renderer, place }: { renderer: object; place: Place }) {
    if (this.problem) throw new Error(`Building the houses around failed: ${this.problem}`)
    const chip: Chip = Reflect.get(renderer, 'backend')
    if (this.arrival) this.write({ chip, arrival: this.arrival })
    const reach = Math.min(this.reach, config.buildings.remoteDistance)
    const { lookedFrom } = this
    if (reach !== lookedFrom.reach || Math.hypot(place.x - lookedFrom.x, place.z - lookedFrom.z) > step) this.look({ place, reach })
    if (this.isBuilding || this.arrival) return
    const next = this.pages.reduce<Page | undefined>((best, page) => (page.isHere || page.isRefused || page.distance > reach || (best && best.distance <= page.distance) ? best : page), undefined)
    if (!next) return
    this.isBuilding = true
    this.worker.postMessage({ kind: 'build', tile: this.pages.indexOf(next), only: next.only, names: this.names })
  }

  /** True once all houses within so many metres are there */
  isReady(within = Infinity) {
    const reach = Math.min(this.reach, config.buildings.remoteDistance, within)
    return this.pages.every(({ isShown, isRefused, distance }) => isShown || isRefused || distance > reach)
  }

  /** Brings the nearest houses at once, for the start */
  async settle({ renderer, place, within }: { renderer: object; place: Place; within: number }) {
    do {
      this.update({ renderer, place })
      await nextTurn()
    } while (!this.isReady(within))
  }

  /** The narrow tops of the light houses by layer: only snow needs them, so they have a file of their own */
  async loadTops(): Promise<Record<string, Float32Array>> {
    const response = await siteFiles.load('data/house-tops.bin')
    if (!response.ok) throw new Error('The tops of the houses are missing, run scripts/cook-houses.mjs')
    const file = await response.arrayBuffer()
    const { port1, port2 } = new MessageChannel()
    return new Promise((resolve, reject) => {
      port1.onmessage = ({ data: { tops, error } }) => {
        port1.close()
        if (error === undefined) resolve(tops)
        else reject(new Error(`Unpacking the tops of the houses failed: ${error}`))
      }
      this.worker.postMessage({ kind: 'tops', file, answer: port2 }, [file, port2])
    })
  }

  private take({ tile, layers, error }: { tile?: number; layers?: Arrival['layers']; error?: string }) {
    this.isBuilding = false
    if (error !== undefined || tile === undefined || !layers) this.problem = error ?? 'no answer'
    else this.arrival = { tile, layers, written: 0 }
  }

  private look({ place, reach }: { place: Place; reach: number }) {
    Object.assign(this.lookedFrom, { x: place.x, z: place.z, reach })
    for (const [tile, page] of this.pages.entries()) {
      page.distance = measureDistance(page.box, place)
      page.isRefused = false
      if (!page.isHere) continue
      // a tile at the edge must not flicker while somebody walks to and fro
      if (page.distance <= reach) this.show({ tile, isShown: true })
      else if (page.distance > reach + config.housePages.late) this.show({ tile, isShown: false })
    }
  }

  private write({ chip, arrival }: { chip: Chip; arrival: Arrival }) {
    const { tile, layers, written } = arrival
    if (written === layers.length) {
      this.arrival = undefined
      this.pages[tile].isHere = true
      return this.show({ tile, isShown: true })
    }
    const { name, shape } = layers[written]
    const mesh = this.meshes.find((mesh) => mesh.name === name)
    if (!mesh) throw new Error(`The houses have no pages for ${name}`)
    while (!mesh.write({ chip, key: tile, shape })) {
      if (this.dropFarthest(this.pages[tile].distance)) continue
      // it stays a light house until the visitor has gone on
      for (const mesh of this.meshes) mesh.drop(tile)
      this.pages[tile].isRefused = true
      this.arrival = undefined
      return
    }
    arrival.written++
  }

  /** False if nothing is farther away than what needs the room */
  private dropFarthest(distance: number) {
    const farthest = this.pages.reduce<Page | undefined>((best, page) => (!page.isHere || page.distance <= Math.max(distance, best?.distance ?? 0) ? best : page), undefined)
    if (!farthest) return false
    const tile = this.pages.indexOf(farthest)
    this.show({ tile, isShown: false })
    for (const mesh of this.meshes) mesh.drop(tile)
    farthest.isHere = false
    return true
  }

  private show({ tile, isShown }: { tile: number; isShown: boolean }) {
    const page = this.pages[tile]
    if (page.isShown === isShown) return
    page.isShown = isShown
    for (const mesh of this.meshes) mesh.show({ key: tile, isShown })
    for (const mesh of this.light) mesh.cover({ key: tile, isCovered: isShown })
    this.onChanged()
  }
}

function measureDistance({ west, east, north, south }: Box, { x, z }: Place) {
  return Math.hypot(Math.max(west - x, x - east, 0), Math.max(north - z, z - south, 0))
}

/** Bytes that a corner takes on the chip */
function countStride({ lists }: TownShape) {
  return Object.values(lists).reduce((sum, { array, itemSize }) => sum + Math.ceil((itemSize * array.BYTES_PER_ELEMENT) / 4) * 4, 0)
}

/** The farthest reach for which the houses around any tile fit into the memory, and the length of the lists for it */
function findReach({ tiles, strides }: { tiles: HouseTile[]; strides: Map<string, number> }) {
  const { megabytes, spare } = config.housePages
  for (let reach = config.buildings.remoteDistance; ; reach -= shorter) {
    const sizes = Object.fromEntries([...strides.keys()].map((name) => [name, findSize({ tiles, name, reach, share: 1 + spare })]))
    const bytes = [...strides].reduce((sum, [name, stride]) => sum + sizes[name].corners * stride + sizes[name].indices * 4, 0)
    if (bytes <= megabytes * 1e6 || reach <= shorter) return { reach, sizes }
  }
}

function findSize({ tiles, name, reach, share }: { tiles: HouseTile[]; name: string; reach: number; share: number }) {
  const most = { corners: 0, indices: 0 }
  for (const { box } of tiles) {
    const around = tiles.filter((tile) => measureDistance(tile.box, { x: (box.west + box.east) / 2, z: (box.north + box.south) / 2 }) <= reach)
    const corners = around.reduce((sum, { sizes }) => sum + (sizes[name]?.corners ?? 0), 0)
    const triangles = around.reduce((sum, { sizes }) => sum + (sizes[name]?.triangles ?? 0), 0)
    most.corners = Math.max(most.corners, Math.ceil(corners * share))
    most.indices = Math.max(most.indices, Math.ceil(triangles * share) * 3)
  }
  return most
}
