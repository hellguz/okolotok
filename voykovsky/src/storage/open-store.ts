/** A store of the browser, or undefined where there is none, such as on pages without https and in some private windows; the page then simply loads and calculates everything */
export async function openStore(name: string): Promise<Cache | undefined> {
  if (!('caches' in globalThis)) return undefined
  return caches.open(name).catch(() => undefined)
}
