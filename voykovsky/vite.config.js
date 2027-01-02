import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { promisify } from 'node:util'
import { gzip } from 'node:zlib'
import { defineConfig } from 'vite'
import { hideAddresses } from './scripts/hide-addresses.mjs'
import { readPlace } from './scripts/read-place.mjs'

const place = readPlace(import.meta.dirname)
/** Data that belongs to the engine and not to a place */
const sharedData = ['scenes', 'font-licences']

export default defineConfig({
  base: './',
  // code of a place lies beside this folder and still means the same three.js
  resolve: { alias: { 'place-parts': place.parts, '@app': resolve(import.meta.dirname, 'src') }, dedupe: ['three'] },
  build: { target: 'esnext', chunkSizeWarningLimit: 3000, copyPublicDir: place.isHome },
  plugins: [placeData(), describePlace(), preloadArea(), copyPlaceFiles(), hideHouses(), cookHouses(), listFiles()],
  worker: { plugins: () => [placeData()] },
})

/** Gives place.json, with defaults for what it leaves out, to whoever imports place-data */
function placeData() {
  return {
    name: 'place-data',
    resolveId: (id) => (id === 'place-data' ? '\0place-data' : undefined),
    load: (id) => (id === '\0place-data' ? `export default ${JSON.stringify(place.data)}` : undefined),
  }
}

/** Title and credits of the place on the page */
function describePlace() {
  return {
    name: 'describe-place',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => {
        if (!html.includes('<!-- credits of the place -->')) return html
        const credits = readFileSync(join(place.folder, 'credits.html'), 'utf8').trim()
        return html.replace('<title>Okolotok</title>', () => `<title>Okolotok · ${place.data.title}</title>`).replace('<!-- credits of the place -->', () => credits)
      },
    },
  }
}

/** The shared files without the data of Voykovsky, and those of the place over them; Voykovsky itself is copied by vite */
function copyPlaceFiles() {
  let folder
  let shared
  return {
    name: 'copy-place-files',
    apply: 'build',
    configResolved: ({ root, build, publicDir }) => {
      folder = resolve(root, build.outDir)
      // the folder may be a link, which would be copied as a link
      shared = publicDir && realpathSync(publicDir)
    },
    closeBundle: () => {
      if (place.isHome || !shared) return
      cpSync(shared, folder, { recursive: true, filter: (path) => isShared(relative(shared, path)) })
      const own = join(place.folder, 'public')
      if (!existsSync(own)) throw new Error(`${place.data.name} has no folder public`)
      cpSync(own, folder, { recursive: true })
    },
  }
}

function isShared(path) {
  const [top, part] = path.split(sep)
  return top !== 'data' || part === undefined || sharedData.includes(part)
}

/** The page starts with the loading screen alone (src/start.ts); this lets the browser fetch the code of the area at the same time */
function preloadArea() {
  return {
    name: 'preload-area',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html, { bundle }) => {
        const area = Object.values(bundle ?? {}).find(({ type, facadeModuleId }) => type === 'chunk' && facadeModuleId?.replaceAll('\\', '/').endsWith('/src/main.ts'))
        if (!area || !html.includes('id="loading"')) return []
        const waiting = [area.fileName, ...area.imports].filter((path) => !html.includes(path))
        return waiting.map((path) => ({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `./${path}` }, injectTo: 'head' }))
      },
    },
  }
}

/** Places with hidesAddresses in place.json publish no numbers and names that lead to a house; before the houses are cooked, which then hold the new numbers */
function hideHouses() {
  let folder
  return {
    name: 'hide-houses',
    apply: 'build',
    configResolved: ({ root, build }) => { folder = resolve(root, build.outDir) },
    closeBundle: () => {
      // previews hold no data
      if (place.hidesAddresses && existsSync(join(folder, 'data/area.json'))) hideAddresses(folder)
    },
  }
}

/** The houses as phones draw them, see scripts/cook-houses.mjs; a process of its own, as they take more memory than vite has */
function cookHouses() {
  let folder
  return {
    name: 'cook-houses',
    apply: 'build',
    configResolved: ({ root, build }) => { folder = resolve(root, build.outDir) },
    closeBundle: () => {
      // previews hold no data
      if (!existsSync(join(folder, 'data/area.json'))) return
      const { status } = spawnSync(process.execPath, ['--max-old-space-size=12000', join(import.meta.dirname, 'scripts/cook-houses.mjs'), folder], { stdio: 'inherit' })
      if (status !== 0) throw new Error('The houses for phones were not made')
    },
  }
}

/** Writes files.json into the build: the script of the page and the hash of every file, by which returning visitors know what is new (src/storage/site-files.ts) */
function listFiles() {
  let folder
  return {
    name: 'list-files',
    apply: 'build',
    configResolved: ({ root, build }) => { folder = resolve(root, build.outDir) },
    closeBundle: () => finishBuild(folder),
  }
}

/** Zips what the server sends as it is, checks the packed maps and lists the files; also for a build that got files after vite was done */
export async function finishBuild(folder) {
  checkPackedMaps(folder)
  await zipFiles(folder)
  const page = join(folder, 'index.html')
  const script = readFileSync(page, 'utf8').match(/<script type="module"[^>]* src="\.\/([^"]+)"/)?.[1]
  if (!script) throw new Error('The built page has no script')
  const paths = listPaths(folder).filter((path) => path !== 'files.json' && path !== 'index.html').sort()
  const files = Object.fromEntries(paths.map((path) => [path.split(sep).join('/'), hashFile(join(folder, path))]))
  writeFileSync(join(folder, 'files.json'), JSON.stringify({ script, files }))
}

/** GitHub Pages zips text but not these, so the build does and the page unpacks them itself (src/storage/site-files.ts) */
const zippedKinds = ['.bin']
const zipFile = promisify(gzip)

async function zipFiles(folder) {
  for (const path of listPaths(folder).filter((path) => zippedKinds.some((kind) => path.endsWith(kind)))) {
    writeFileSync(join(folder, `${path}.gz`), await zipFile(readFileSync(join(folder, path)), { level: 9 }))
    rmSync(join(folder, path))
  }
}

/** A map that scripts/pack-public.py has packed must still be the one it was packed from; its PNG stays for the previews, and no visitor loads it */
function checkPackedMaps(folder) {
  const note = join(folder, 'data/packed.json')
  if (!existsSync(note)) return
  for (const [name, hash] of Object.entries(JSON.parse(readFileSync(note, 'utf8')))) {
    const [source, packed] = [join(folder, 'data', name), join(folder, 'data', name.replace(/\.png$/, '.webp'))]
    if (!existsSync(packed)) throw new Error(`${packed} is missing, run scripts/pack-public.py`)
    if (!existsSync(source) || hashFile(source) !== hash) throw new Error(`${name} has changed since it was packed, run scripts/pack-public.py`)
  }
  rmSync(note)
}

function listPaths(folder) {
  return readdirSync(folder, { recursive: true }).filter((path) => statSync(join(folder, path)).isFile())
}

function hashFile(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16)
}
