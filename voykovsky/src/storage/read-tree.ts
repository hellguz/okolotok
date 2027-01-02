import { fineness, type PackedList } from './pack-tree'

const kinds = { Float32Array, Float64Array, Int8Array, Int16Array, Int32Array, Uint8Array, Uint16Array, Uint32Array }

/** What pack-tree.ts has packed; every list gets memory of its own, so that the page can let go of each alone */
export function readTree(file: ArrayBuffer): unknown {
  const length = new DataView(file).getUint32(0, true)
  const bytes = new Uint8Array(file)
  return JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length)), (_, item) => (typeof item?.$list === 'string' ? readList({ bytes, begin: 4 + length, list: item }) : item))
}

function readList({ bytes, begin, list: { $list, start, bytes: size, stride, isCounted } }: { bytes: Uint8Array; begin: number; list: PackedList }) {
  const from = begin + start
  const kind = Object.entries(kinds).find(([name]) => name === $list)?.[1]
  if (!kind) throw new Error(`A packed file holds an unknown list, ${$list}`)
  if (!stride) return new kind(bytes.slice(from, from + size).buffer)
  const count = size / 4
  const values = new Int32Array(count)
  const [second, third, fourth] = [from + count, from + count * 2, from + count * 3]
  for (let i = 0; i < count; i++) {
    const folded = bytes[from + i] | (bytes[second + i] << 8) | (bytes[third + i] << 16) | (bytes[fourth + i] << 24)
    values[i] = ((folded >>> 1) ^ -(folded & 1)) + (i < stride ? 0 : values[i - stride])
  }
  if (!isCounted) return new kind(values.buffer)
  const numbers = new Float32Array(values.buffer)
  for (let i = 0; i < count; i++) numbers[i] = values[i] / fineness
  return numbers
}
