import type { TypedArray } from 'three/webgpu'
import type { CornerList } from './town-shape'

/** Corners seen lately that are remembered. A corner that is like an earlier one nearly always belongs to the same window or railing, so this small memory finds what a table of all corners would, without its megabytes */
const slots = 1 << 16
/** Corners after which a shape that has kept more than this share of them is left as it is: walls and railings would lose a few corners in a hundred for a tenth of a second of work each */
const [sample, worthShare] = [100000, 0.9]

/** Makes one corner of those that are alike in every list: boxes that follow each other meet in corners with the same place, direction and colour. Shortens the lists to the corners that are left, in their old order, and gives the triangles their new numbers; nothing of this where too little would be gained */
export function weldCorners({ lists, triangles }: { lists: Record<string, CornerList>; triangles: Uint32Array[] }): Record<string, CornerList> {
  const { position, normal, ...others } = lists
  if (!(position.array instanceof Float32Array) || position.itemSize !== 3) throw new Error('Corners are welded by plain places of three numbers')
  // bit by bit, so that no place counts as another
  const places = new Uint32Array(position.array.buffer, position.array.byteOffset, position.array.length)
  const turned = normal?.array
  const rest = [...(normal ? [normal] : []), ...Object.values(others)].map(toWords)
  const count = places.length / 3
  const lately = new Int32Array(slots).fill(-1)
  const moved = new Uint32Array(count)
  let kept = 0
  for (let i = 0; i < count; i++) {
    const at = i * 3
    const [x, y, z] = [places[at], places[at + 1], places[at + 2]]
    let hash = Math.imul(x ^ Math.imul(y, 0x85ebca6b) ^ Math.imul(z, 0xc2b2ae35), 0x9e3779b1)
    if (turned) hash = Math.imul(hash ^ (turned[at] * 961 + turned[at + 1] * 31 + turned[at + 2]), 0x9e3779b1)
    const slot = hash >>> 16
    const like = lately[slot]
    if (like >= 0 && places[like * 3] === x && places[like * 3 + 1] === y && places[like * 3 + 2] === z && isSame(rest, like, i)) {
      moved[i] = moved[like]
      continue
    }
    lately[slot] = i
    moved[i] = kept++
    if (i === sample && kept > sample * worthShare) return lists
  }
  if (kept === count) return lists
  for (const list of triangles) for (let i = 0; i < list.length; i++) list[i] = moved[list[i]]
  return Object.fromEntries(Object.entries(lists).map(([name, list]) => [name, { ...list, array: shorten({ array: list.array, itemSize: list.itemSize, moved, kept }) }]))
}

/** The numbers of a list in as few whole numbers as hold them, so that two corners compare in few steps */
interface Words { view: ArrayLike<number>; size: number }

function toWords({ array, itemSize }: CornerList): Words {
  const isWhole = array.byteOffset % 4 === 0 && (itemSize * array.BYTES_PER_ELEMENT) % 4 === 0
  return isWhole ? { view: new Uint32Array(array.buffer, array.byteOffset, array.byteLength / 4), size: (itemSize * array.BYTES_PER_ELEMENT) / 4 } : { view: array, size: itemSize }
}

function isSame(lists: Words[], a: number, b: number) {
  for (let l = 0; l < lists.length; l++) {
    const { view, size } = lists[l]
    for (let k = 0; k < size; k++) if (view[a * size + k] !== view[b * size + k]) return false
  }
  return true
}

/** The numbers of the corners that stay, moved up into a list of their own; the first corner with a new number is the one that stays */
function shorten({ array, itemSize, moved, kept }: { array: TypedArray; itemSize: number; moved: Uint32Array; kept: number }) {
  let next = 0
  for (let i = 0; i < moved.length; i++) {
    if (moved[i] !== next) continue
    if (i > next) for (let k = 0; k < itemSize; k++) array[next * itemSize + k] = array[i * itemSize + k]
    next++
  }
  return array.slice(0, kept * itemSize)
}
