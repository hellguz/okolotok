import { Box3, Vector3 } from 'three/webgpu'
import { config } from '../config'
import { NearbyItems } from '../materials/nearby-items'
import { pickMarkShape, type MarkKind } from './weathering/pick-mark-shape'
import { placeStain } from './weathering/place-stain'

/** Metres around and below a roof in which its shade is worked out */
export const shelterReach = { side: 2.5, down: 4.8 }
/** Height above and depth below a line at which its dirt has gone; side is how far it gets from the line, ends how much more there is at both ends of it */
export interface Stain { a: Vector3; b: Vector3; up?: number; down?: number; side: number; strength: number; damp?: number; ends?: number; /** Direction along the wall, for upright lines */ right?: Vector3 }
/** One piece of dirt, leak or repair on a wall, between two points of its upper edge; chance from 0 to 1 picks its shape, start is where a strip begins in metres, tint a factor for the colour where the mark is strongest */
export interface Mark { a: Vector3; b: Vector3; height: number; kind: MarkKind; chance: number; tint: number[]; strength: number; start?: number; /** How much water takes this way: gloss when damp, and for the weather */ path?: number; /** A strip that ends with its edge, fading at both ends */ isCut?: boolean }

/** Metres in front of and behind its line in which a mark lies on surfaces */
export const markDepth = 0.2

/** Traces as plain numbers, for the way from a worker to the page: per item its values, then the lowest and the highest corner of its reach */
export interface TraceList { shelters: Float64Array; stains: Float64Array }

/** Numbers of one item of either kind, and those with its reach */
const [valueCount, itemCount] = [16, 22]

const kinds = ['shelters', 'stains'] as const

/** What small parts of buildings leave on their surroundings: shade under canopies and balconies, dirt below sills, beside pipes and at the foot of walls */
export class Traces {
  readonly shelters: NearbyItems
  readonly stains: NearbyItems

  /** Set where the traces are only collected, to be handed on by list() */
  private readonly listed: { shelters: number[]; stains: number[] } | undefined

  constructor({ halfX, halfZ, isListed = false }: { halfX: number; halfZ: number; isListed?: boolean }) {
    this.shelters = new NearbyItems(halfX, halfZ, valueCount / 4)
    this.stains = new NearbyItems(halfX, halfZ, valueCount / 4)
    this.listed = isListed ? { shelters: [], stains: [] } : undefined
  }

  /** All that was collected, in the order in which it came */
  list(): TraceList {
    return { shelters: Float64Array.from(this.listed?.shelters ?? []), stains: Float64Array.from(this.listed?.stains ?? []) }
  }

  /** Adds what another one has collected */
  take(list: TraceList) {
    for (const kind of kinds) {
      const numbers = list[kind]
      for (let i = 0; i < numbers.length; i += itemCount) {
        const reach = new Box3(new Vector3().fromArray(numbers, i + valueCount), new Vector3().fromArray(numbers, i + valueCount + 3))
        this[kind].add({ values: Array.from(numbers.subarray(i, i + valueCount)), reach })
      }
    }
  }

  private add({ kind, values, reach }: { kind: (typeof kinds)[number]; values: number[]; reach: Box3 }) {
    if (!this.listed) return this[kind].add({ values, reach })
    this.listed[kind].push(...values, ...reach.min.toArray(), ...reach.max.toArray())
  }

  /** Flat roof or slab by its four corners in order; only what lies below it gets darker */
  addShelter(corners: Vector3[]) {
    const reach = new Box3().setFromPoints(corners)
    reach.min.x -= shelterReach.side
    reach.min.z -= shelterReach.side
    reach.max.x += shelterReach.side
    reach.max.z += shelterReach.side
    reach.min.y -= shelterReach.down
    this.add({ kind: 'shelters', values: corners.flatMap(({ x, y, z }) => [x, y, z, 0]), reach })
  }

  /** Dirt along a line, see place-stain.ts for what becomes of it */
  addStain(stain: Stain) {
    if (stain.strength > 0) for (const mark of placeStain(stain)) this.addMark(mark)
  }

  addMark({ a, b, height, kind, chance, tint: [red, green, blue], strength, start, path = 0, isCut = false }: Mark) {
    const width = Math.hypot(b.x - a.x, b.z - a.z)
    const full = Math.min(strength * config.weathering.amount, 1)
    if (!config.weathering.isOn || full <= 0 || width < 0.05) return
    const { place, channel } = pickMarkShape({ kind, chance, width, start })
    const reach = new Box3().setFromPoints([a, b])
    reach.expandByScalar(markDepth)
    reach.min.y = Math.min(a.y, b.y) - height
    reach.max.y = Math.max(a.y, b.y)
    const look = [red, green, blue].map((factor) => 1 + (factor - 1) * full)
    // whole numbers hold the channel and whether the ends fade, the rest is the water
    const code = channel + (isCut ? 2 : 0) + Math.min(path, 0.95)
    this.add({ kind: 'stains', values: [a.x, a.y, a.z, width, (b.x - a.x) / width, (b.z - a.z) / width, height, (b.y - a.y) / width, ...place, ...look, code], reach })
  }

  /** Call once after everything is built and before the first picture */
  finish() {
    this.shelters.finish()
    this.stains.finish()
  }
}
