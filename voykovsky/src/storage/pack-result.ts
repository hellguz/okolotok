/** Lists of numbers in a packed result start at multiples of this many bytes */
const step = 8

/** What stands in the text for something that JSON cannot tell: a list of numbers, undefined, or a number without end */
export interface Stand { $: string; start?: number; length?: number }

/** Joins a result of nested objects, lists and typed arrays into one file: the length of a text, the text, then all numbers */
export function packResult(result: unknown): Blob {
  const parts: ArrayBufferView<ArrayBuffer>[] = []
  const places = new Map<unknown, Stand>()
  const state = { parts, places, size: 0 }
  const text = new TextEncoder().encode(JSON.stringify(describe({ value: result, state })))
  const head = new Uint8Array(alignUp(4 + text.length))
  new DataView(head.buffer).setUint32(0, text.length)
  head.set(text, 4)
  return new Blob([head, ...parts.flatMap((part) => [part, new Uint8Array(alignUp(part.byteLength) - part.byteLength)])])
}

interface State { parts: ArrayBufferView<ArrayBuffer>[]; places: Map<unknown, Stand>; size: number }

function describe({ value, state }: { value: unknown; state: State }): unknown {
  if (value === undefined) return { $: 'undefined' }
  if (typeof value === 'number' && (!Number.isFinite(value) || Object.is(value, -0))) return { $: Object.is(value, -0) ? '-0' : String(value) }
  if (typeof value !== 'object' || value === null) return value
  if (isNumbers(value)) return describeNumbers({ value, state })
  if (Array.isArray(value)) return value.map((entry) => describe({ value: entry, state }))
  if (value instanceof Map || value instanceof Set) throw new Error('Results with maps or sets cannot be kept')
  return Object.fromEntries(Object.entries(value).map(([name, entry]) => [name, describe({ value: entry, state })]))
}

/** The same list in two places stays one list */
function describeNumbers({ value, state }: { value: ArrayBufferView<ArrayBuffer>; state: State }): Stand {
  const known = state.places.get(value)
  if (known) return known
  const stand = { $: value.constructor.name, start: state.size, length: value.byteLength }
  state.places.set(value, stand)
  state.parts.push(value)
  state.size += alignUp(value.byteLength)
  return stand
}

function isNumbers(value: object): value is ArrayBufferView<ArrayBuffer> {
  return ArrayBuffer.isView(value) && value.buffer instanceof ArrayBuffer
}

function alignUp(size: number) {
  return Math.ceil(size / step) * step
}
