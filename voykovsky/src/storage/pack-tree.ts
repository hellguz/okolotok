/** Numbers back whose value each number is told as a difference: lists hold one to twelve numbers that belong together */
const strides = [1, 2, 3, 4, 12]
/** Parts of one by which plain numbers are counted where all of a list fit, as roundPlaces in cooking/round-places.ts leaves them */
export const fineness = 2048

/** How one list lies in the file: its kind, the number of its items, the stride of its differences (0 for bytes as they are), and whether its numbers are counted by fineness */
export interface PackedList { $list: string; start: number; bytes: number; stride: number; isCounted: boolean }

/** Any nested objects as one file: their text first, with the lists of numbers behind it, which read-tree.ts takes out again. Lists of four-byte numbers are told as differences, all lowest bytes first, so that zipping makes a third of them. Needs neither the page nor Node */
export function packTree(tree: unknown): Uint8Array {
  const lists: Uint8Array[] = []
  let size = 0
  const text = new TextEncoder().encode(JSON.stringify(tree, (_, item) => {
    if (!ArrayBuffer.isView(item)) return item
    const { bytes, stride, isCounted } = packList(item)
    const start = size
    lists.push(bytes)
    size += bytes.length
    return { $list: item.constructor.name, start, bytes: bytes.length, stride, isCounted } satisfies PackedList
  }))
  const begin = 4 + text.length
  const file = new Uint8Array(begin + size)
  new DataView(file.buffer).setUint32(0, text.length, true)
  file.set(text, 4)
  let at = begin
  for (const bytes of lists) {
    file.set(bytes, at)
    at += bytes.length
  }
  return file
}

function packList(list: ArrayBufferView) {
  const plain = new Uint8Array(list.buffer, list.byteOffset, list.byteLength)
  if (!(list instanceof Float32Array || list instanceof Uint32Array) || list.length === 0) return { bytes: plain, stride: 0, isCounted: false }
  const isCounted = list instanceof Float32Array && list.every((value) => Number.isInteger(value * fineness) && Math.abs(value * fineness) < 2 ** 30)
  const values = isCounted ? Int32Array.from(list, (value) => value * fineness) : new Int32Array(list.buffer, list.byteOffset, list.length)
  const [stride] = strides.map((stride) => ({ stride, cost: countBytes({ values, stride }) })).sort((a, b) => a.cost - b.cost).map(({ stride }) => stride)
  const bytes = new Uint8Array(values.length * 4)
  for (let i = 0; i < values.length; i++) {
    const folded = foldStep({ values, i, stride })
    for (let part = 0; part < 4; part++) bytes[part * values.length + i] = folded >>> (part * 8)
  }
  return { bytes, stride, isCounted }
}

/** Steps up and down as small numbers without a sign */
function foldStep({ values, i, stride }: { values: Int32Array; i: number; stride: number }) {
  const step = (values[i] - (i < stride ? 0 : values[i - stride])) | 0
  return (step << 1) ^ (step >> 31)
}

function countBytes({ values, stride }: { values: Int32Array; stride: number }) {
  let sum = 0
  for (let i = 0; i < values.length; i++) sum += 32 - Math.clz32(foldStep({ values, i, stride }))
  return sum
}
