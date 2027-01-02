/** Milliseconds to wait before a file whose connection broke is asked for again; after the last wait a failure counts */
const retryWaits = [300, 1200, 3500]

/** A file with all of its content, asked for again when the connection breaks or the server stumbles, as mobile networks do; what the server answers for good, such as 404, comes back as it is */
export async function fetchWhole(request: { address: string; cache?: RequestCache; priority?: RequestPriority }) {
  for (const wait of retryWaits) {
    const response = await readWhole(request).catch(() => undefined)
    if (response) return response
    await new Promise((resolve) => setTimeout(resolve, wait))
  }
  return readWhole(request)
}

/** Rejects as well when the content stops on its way, which fetch alone only tells whoever reads it later */
async function readWhole({ address, cache = 'default', priority = 'auto' }: { address: string; cache?: RequestCache; priority?: RequestPriority }) {
  const response = await fetch(address, { cache, priority })
  if (response.status >= 500) throw new Error(`${response.status} for ${address}`)
  if (!response.ok) return response
  return new Response(await response.arrayBuffer(), { status: response.status, statusText: response.statusText, headers: response.headers })
}
