import { fetchWhole } from '../storage/fetch-whole'
import { openStore } from '../storage/open-store'
import { storeNames } from '../storage/store-names'
import type { ShapeData } from './shape-tasks'

/** Loads one file of the place inside a worker, like storage/site-files.ts does it on the page: a file whose hash is unchanged comes from the store of the browser. So the worker need not wait until the page has time to hand the file over; base is the address of the page */
export async function loadShapeData<Data = unknown>({ base, name }: { base: string; name: keyof ShapeData }): Promise<Data> {
  const [list, store] = await Promise.all([loadList(base), openStore(storeNames.files)])
  const path = `data/${name}.json`
  const hash: string | undefined = list?.files[path]
  const address = new URL(hash ? `${path}?${hash}` : path, base).href
  const kept = hash ? await store?.match(address).catch(() => undefined) : undefined
  // before the many pictures that the page asks for at the same time
  const response = kept ?? await fetchWhole({ address, priority: 'high' })
  if (!response.ok) throw new Error(`${response.status} for ${path}`)
  return response.json()
}

/** The hashes of all files of the build, always fresh from the server; none while developing */
async function loadList(base: string): Promise<{ files: Record<string, string> } | undefined> {
  if (!import.meta.env.PROD) return undefined
  const response = await fetchWhole({ address: new URL('files.json', base).href, cache: 'no-store', priority: 'high' }).catch(() => undefined)
  return response?.ok ? response.json() : undefined
}
