import { fetchWhole } from './fetch-whole'
import { findHash } from './find-hash'
import { openStore } from './open-store'
import { mostResults, storeNames } from './store-names'
import { sessionItems } from './place-items'

/** Written into every build by vite.config.js: the script of the page and the hash of each file by its path */
interface FileList { script: string; files: Record<string, string> }

const reloadedKey = 'reloaded for'
const zipped = '.gz'

/** Loads the files of the site. The list of their hashes always comes fresh from the server; a file whose hash is unchanged comes from the store of the browser, so a new build is seen at once and the rest is not sent again */
class SiteFiles {
  /** Files asked for and arrived, for showing how far the start is */
  asked = 0
  arrived = 0
  private list = loadList()
  private store = openStore(storeNames.files)
  private ahead = new Map<string, Promise<Response>>()

  /** Files that load() gives out later, asked for while the code that needs them is still on its way; paths are relative to the page */
  askAhead(paths: string[]) {
    for (const path of paths) {
      const loading = this.request(path)
      this.ahead.set(path, loading)
      // whoever loads the file hears of a failure
      loading.catch(() => undefined)
    }
  }

  /** path is relative to the page */
  async load(path: string): Promise<Response> {
    const early = this.ahead.get(path)
    if (!early) return this.request(path)
    this.ahead.delete(path)
    return early
  }

  /** For loaders that only take an address; give it back with URL.revokeObjectURL() */
  async loadAddress(path: string) {
    return URL.createObjectURL(await this.loadBlob(path))
  }

  async loadBlob(path: string) {
    const response = await this.load(path)
    if (!response.ok) throw new Error(`${response.status} for ${path}`)
    return response.blob()
  }

  /** Deletes what older builds have left and results beyond the limit, the oldest first; call it once the start is over */
  async clean() {
    const [list, store, results] = await Promise.all([this.list, this.store, openStore(storeNames.results)])
    if (!list || !store || !results) return
    for (const { url } of await store.keys()) if (isOld({ list, url })) await store.delete(url)
    let room = mostResults * 1e6
    for (const { url } of [...await results.keys()].reverse()) {
      const kept = isOld({ list, url }) ? undefined : await results.match(url)
      room -= Number(kept?.headers.get('Content-Length') ?? 0)
      if (!kept || room < 0) await results.delete(url)
    }
  }

  private async request(path: string) {
    this.asked++
    const [list, store] = await Promise.all([this.list, this.store])
    const sent = (list && findPacked({ list, path })) ?? path
    const response = await this.find({ path: sent, hash: list?.files[sent], store })
    this.arrived++
    return sent.endsWith(zipped) ? unzip(response) : response
  }

  private async find({ path, hash, store }: { path: string; hash: string | undefined; store: Cache | undefined }) {
    if (!hash) return fetchWhole({ address: `./${path}` })
    const address = `./${path}?${hash}`
    const kept = await store?.match(address).catch(() => undefined)
    if (kept) return kept
    // the store keeps it, so the browser need not do that a second time
    const response = await fetchWhole({ address, cache: store ? 'no-store' : 'default' })
    if (store && response.ok) void keep({ store, address, hash, response: response.clone() })
    return response
  }
}

export const siteFiles = new SiteFiles()

async function loadList(): Promise<FileList | undefined> {
  if (!import.meta.env.PROD) return undefined
  const response = await fetchWhole({ address: './files.json', cache: 'no-store' }).catch(() => undefined)
  if (!response?.ok) return undefined
  const list: FileList = await response.json()
  await followBuild(list)
  return list
}

/** The build holds some files only in a smaller form with the same content: zipped (vite.config.js), or a map as a lossless WebP (scripts/pack-public.py). Whoever loads a file names the plain one and gets its content; a PNG that stays beside its WebP is for the previews */
function findPacked({ list, path }: { list: FileList; path: string }) {
  return [`${path}${zipped}`, path.replace(/\.png$/, '.webp')].find((packed) => packed !== path && packed in list.files)
}

/** The store keeps the zipped file, and the browser unpacks it beside the page */
function unzip(response: Response) {
  if (!response.ok || !response.body) return response
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip')), { status: response.status })
}

/** Browsers may keep the page itself for a while; when the server has a newer one, the page starts again with that, once */
async function followBuild({ script, files }: FileList) {
  const running = document.querySelector<HTMLScriptElement>('script[type=module]')?.src
  // a file of the same build, such as the script of the preview page, is new as well
  if (!running || Object.keys(files).some((path) => new URL(path, document.baseURI).href === running) || sessionItems.getItem(reloadedKey) === script) return
  sessionItems.setItem(reloadedKey, script)
  location.reload()
  await new Promise(() => undefined)
}

/** Only what is complete and belongs to the list; a full disk just means that the file is sent again next time */
async function keep({ store, address, hash, response }: { store: Cache; address: string; hash: string; response: Response }) {
  try {
    const data = await response.arrayBuffer()
    if (await findHash(data) === hash) await store.put(address, new Response(data))
  } catch {
    // the next visit loads it again
  }
}

/** Whether an entry of this site is of no use to the build of the list; other sites on the same address keep theirs */
function isOld({ list, url }: { list: FileList; url: string }) {
  const home = new URL('./', document.baseURI).href
  if (!url.startsWith(home)) return false
  const { pathname, search } = new URL(url)
  const path = decodeURIComponent(pathname).slice(new URL(home).pathname.length)
  // results lie below the script that has calculated them, whose name changes with its content
  if (!search) return !Object.keys(list.files).some((file) => path.startsWith(`${file}/`))
  return list.files[path] !== search.slice(1)
}
