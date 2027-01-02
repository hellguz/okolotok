import type { Stand } from './pack-result'

const kinds = { Float32Array, Float64Array, Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array }

/** The opposite of packResult(); every list of numbers gets memory of its own, which can be handed over or freed alone */
export function unpackResult(packed: ArrayBuffer): { result: unknown; buffers: ArrayBuffer[] } {
  const length = new DataView(packed).getUint32(0)
  const text = new TextDecoder().decode(new Uint8Array(packed, 4, length))
  const state = { packed, first: Math.ceil((4 + length) / 8) * 8, lists: new Map<number | string, ArrayBufferView<ArrayBuffer>>() }
  const result = restore({ value: JSON.parse(text), state })
  return { result, buffers: Array.from(state.lists.values(), ({ buffer }) => buffer) }
}

interface State { packed: ArrayBuffer; first: number; lists: Map<number | string, ArrayBufferView<ArrayBuffer>> }

function restore({ value, state }: { value: unknown; state: State }): unknown {
  if (typeof value !== 'object' || value === null) return value
  if (Array.isArray(value)) return value.map((entry) => restore({ value: entry, state }))
  if (isStand(value)) return restoreStand({ stand: value, state })
  return Object.fromEntries(Object.entries(value).map(([name, entry]) => [name, restore({ value: entry, state })]))
}

function restoreStand({ stand: { $: kind, start, length }, state: { packed, first, lists } }: { stand: Stand; state: State }) {
  if (kind === 'undefined') return undefined
  if (start === undefined || length === undefined) return Number(kind)
  // empty lists share their place with the next one
  const key = `${start} ${length} ${kind}`
  const known = lists.get(key)
  if (known) return known
  const create = Object.entries(kinds).find(([name]) => name === kind)?.[1]
  if (!create) throw new Error(`Unknown list of numbers in a kept result: ${kind}`)
  const list = new create(packed.slice(first + start, first + start + length))
  lists.set(key, list)
  return list
}

function isStand(value: object): value is Stand {
  return '$' in value
}
