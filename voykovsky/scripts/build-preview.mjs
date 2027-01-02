import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { build } from 'vite'
import { readPlace } from './read-place.mjs'

/** The code of the app, and what vite.config.js reads for the place itself */
const codeFolders = ['src', 'place']
const pages = ['index.html', 'preview.html']
/** Builds of older code are deleted once nobody can be using them any more */
const keepMs = 60 * 60000

/** Builds app and preview from the code in the project unless exactly this code was built before; resolves to the folder, which holds no data and no textures */
export async function buildPreview(project) {
  const folder = join(project, '.preview-build')
  const files = [...pages, 'vite.config.js', 'place.json', 'credits.html', 'scripts/read-place.mjs', ...codeFolders.flatMap((name) => readdirSync(join(project, name), { recursive: true }).map((file) => join(name, file)).sort())].map((file) => join(project, file)).filter((file) => statSync(file).isFile())
  const place = readPlace(project)
  const ownCode = join(place.folder, 'src')
  if (!place.isHome) files.push(join(place.folder, 'place.json'), join(place.folder, 'credits.html'), ...(existsSync(ownCode) ? readdirSync(ownCode, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name)).sort() : []))
  const hash = createHash('sha256')
  for (const file of files) hash.update(relative(project, file)).update(readFileSync(file))
  const out = join(folder, hash.digest('hex').slice(0, 16))
  if (existsSync(out)) return out
  // two agents may build the same code at once, so a build only gets its name when it is complete
  const draft = `${out}-${process.pid}`
  await build({ root: project, logLevel: 'error', publicDir: false, build: { outDir: draft, emptyOutDir: true, reportCompressedSize: false, rolldownOptions: { input: pages.map((page) => join(project, page)) } } })
  try {
    renameSync(draft, out)
  } catch (error) {
    if (!existsSync(out)) throw error
    rmSync(draft, { recursive: true })
  }
  for (const name of readdirSync(folder)) {
    const old = join(folder, name)
    if (old !== out && Date.now() - statSync(old).mtimeMs > keepMs) rmSync(old, { recursive: true })
  }
  return out
}
