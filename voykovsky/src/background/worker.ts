import { findHash } from '../storage/find-hash'
import { openStore } from '../storage/open-store'
import { packResult } from '../storage/pack-result'
import { storeNames } from '../storage/store-names'
import { unpackResult } from '../storage/unpack-result'
import { tellPacking } from '../textures/packing'
import { tasks } from './tasks'

/** Tasks whose result only depends on their input and on this script; water maps are read from files, which are kept themselves */
const kept = ['lamps', 'tree', 'bareTree', 'occluders', 'cloudNoise', 'clearSkies', 'coverTile', 'vehicles']
/** Tasks whose result is a tree in several details, whose lists of numbers belong to it alone */
const trees = ['tree', 'bareTree']
/** Results that go into the store once the start is over */
const waiting = new Map<string, Blob>()

self.addEventListener('message', async ({ data }) => {
  if (data.isLast) return void (await finish())
  if ('blocks' in data) return tellPacking(data.blocks)
  try {
    const { result, buffers } = await run(data)
    self.postMessage({ id: data.id, result }, { transfer: buffers })
  } catch (error) {
    // a promise that fails in here would not reach the page
    self.postMessage({ id: data.id, error: String(error) })
  }
})

async function run({ name, input, keeps }: { name: string; input: unknown; keeps: boolean }): Promise<{ result: unknown; buffers: ArrayBuffer[] }> {
  const address = keeps && kept.includes(name) ? await findAddress({ name, input }) : undefined
  const known = address && await readKept(address)
  if (known) return known
  const result = await Reflect.get(tasks, name)(input)
  if (address) waiting.set(address, packResult(result))
  return { result, buffers: trees.includes(name) ? [...new Set(listBuffers(result))] : Array.isArray(result) ? result.flatMap(buffersOf) : [] }
}

/** Below the address of this script, whose name changes with its content; so a new build never finds results of an old one */
async function findAddress({ name, input }: { name: string; input: unknown }) {
  if (!('caches' in self) || !('CompressionStream' in self)) return undefined
  return `${self.location.origin}${self.location.pathname}/${name}/${await findHash(new TextEncoder().encode(JSON.stringify(input ?? null)))}`
}

async function readKept(address: string) {
  try {
    const found = await (await openStore(storeNames.results))?.match(address)
    if (!found?.body) return undefined
    return unpackResult(await new Response(found.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
  } catch {
    // a damaged entry is calculated again
    return undefined
  }
}

/** Packs and keeps what this worker has calculated, then ends it */
async function finish() {
  const store = waiting.size > 0 ? await openStore(storeNames.results) : undefined
  for (const [address, result] of waiting) {
    if (!store) break
    try {
      const packed = await new Response(result.stream().pipeThrough(new CompressionStream('gzip'))).blob()
      await store.put(address, new Response(packed, { headers: { 'Content-Length': String(packed.size) } }))
    } catch {
      // no room: it is calculated again next time
      break
    }
  }
  self.close()
}

/** Pixels of a list of pictures are handed over instead of copied, a copy would hold up the page */
function buffersOf(item: object): ArrayBuffer[] {
  return Object.values(item).flatMap((value) => value instanceof Uint8Array && value.buffer instanceof ArrayBuffer ? [value.buffer] : [])
}

/** The memory of all lists of numbers in nested objects */
function listBuffers(item: unknown): ArrayBuffer[] {
  if (ArrayBuffer.isView(item)) return item.buffer instanceof ArrayBuffer ? [item.buffer] : []
  return typeof item === 'object' && item !== null ? Object.values(item).flatMap(listBuffers) : []
}
