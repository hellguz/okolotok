import { StorageBufferAttribute, type Box3, type Node } from 'three/webgpu'
import { int, Loop, positionWorld, storage, vec3 } from 'three/tsl'

/** Size of a slot in metres, sideways and upright, and the height where the lowest ones start */
const [wide, tall, foot] = [4, 3, -9]
const levels = 32
/** Bits of a slot that hold the length of its list */
const countBits = 6
const longest = 2 ** countBits - 1

/** Many small things all over the map that change surfaces close to them: every pixel looks only at those listed for its slot of the map */
export class NearbyItems {
  private readonly numbers: number[] = []
  private readonly lists = new Map<number, number[]>()
  private readonly columns: number
  private readonly rows: number
  private readonly items = new StorageBufferAttribute(new Float32Array(4), 4)
  private readonly slots = new StorageBufferAttribute(new Uint32Array(1), 1)

  /** size is the count of vec4 per item */
  constructor(private readonly halfX: number, private readonly halfZ: number, private readonly size: number) {
    this.columns = Math.ceil((halfX * 2) / wide)
    this.rows = Math.ceil((halfZ * 2) / wide)
  }

  /** reach is the space in which the item changes anything */
  add({ values, reach: { min, max } }: { values: number[]; reach: Box3 }) {
    if (values.length !== this.size * 4) throw new Error(`An item needs ${this.size * 4} numbers, not ${values.length}`)
    const index = this.numbers.length / values.length
    this.numbers.push(...values)
    for (let y = this.toLevel(min.y); y <= this.toLevel(max.y); y++)
      for (let z = toSlot({ at: min.z, half: this.halfZ, count: this.rows }); z <= toSlot({ at: max.z, half: this.halfZ, count: this.rows }); z++)
        for (let x = toSlot({ at: min.x, half: this.halfX, count: this.columns }); x <= toSlot({ at: max.x, half: this.halfX, count: this.columns }); x++) this.list({ slot: (y * this.rows + z) * this.columns + x, index })
  }

  /** Call once after all items are added and before the first picture */
  finish() {
    const start = this.columns * this.rows * levels
    const slots = new Uint32Array(start + [...this.lists.values()].reduce((sum, list) => sum + list.length, 0))
    let next = start
    for (const [slot, list] of this.lists) {
      slots[slot] = next * 2 ** countBits + list.length
      slots.set(list, next)
      next += list.length
    }
    fill({ buffer: this.slots, array: slots })
    fill({ buffer: this.items, array: this.numbers.length ? new Float32Array(this.numbers) : new Float32Array(4) })
    this.lists.clear()
  }

  /** Runs over all items near a place, for use inside Fn; read gives the parts of the item */
  visit(use: (read: (part: number) => Node<'vec4'>) => void, spot: Node<'vec3'> = positionWorld) {
    const slots = storage(this.slots, 'uint').toReadOnly()
    const items = storage(this.items, 'vec4').toReadOnly()
    const place = spot.add(vec3(this.halfX, -foot, this.halfZ)).div(vec3(wide, tall, wide)).floor().clamp(vec3(0), vec3(this.columns - 1, levels - 1, this.rows - 1))
    const slot = slots.element(int(place.y.mul(this.rows).add(place.z).mul(this.columns).add(place.x))).toVar()
    const start = int(slot.shiftRight(countBits)).toVar()
    Loop({ start: int(0), end: int(slot.bitAnd(longest)), type: 'int', condition: '<' }, ({ i }) => {
      const first = int(slots.element(start.add(i))).mul(this.size).toVar()
      use((part) => items.element(first.add(part)))
    })
  }

  private list({ slot, index }: { slot: number; index: number }) {
    const list = this.lists.get(slot) ?? []
    this.lists.set(slot, list)
    if (list.length < longest) list.push(index)
  }

  private toLevel(y: number) {
    return Math.min(Math.max(Math.floor((y - foot) / tall), 0), levels - 1)
  }
}

function toSlot({ at, half, count }: { at: number; half: number; count: number }) {
  return Math.min(Math.max(Math.floor((at + half) / wide), 0), count - 1)
}

/** The buffers are read by shaders that are written before the items are known */
function fill({ buffer, array }: { buffer: StorageBufferAttribute; array: Uint32Array | Float32Array }) {
  buffer.array = array
  Object.assign(buffer, { count: array.length / buffer.itemSize })
  buffer.needsUpdate = true
}
