/** Download the CC0 texture sets listed in data/sources/textures.json; run: node scripts/fetch-textures.mjs [--force], then python scripts/compress-textures.py for the small files the app loads */
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { parseArgs, promisify } from 'node:util'
import { inflateRaw } from 'node:zlib'

const list = new URL('../data/sources/textures.json', import.meta.url)
const folder = new URL('../data/raw/textures/', import.meta.url)
/** Remembers which asset each name holds, so changing the list downloads the set again */
const lock = new URL('fetched.json', folder)
const allMaps = ['color', 'normal', 'rough']
const headers = { 'User-Agent': 'texture-fetch/2.0' }
const loaders = { 'Poly Haven': loadPolyHaven, ambientCG: loadAmbientCg }
const inflate = promisify(inflateRaw)
const { values: { force } } = parseArgs({ options: { force: { type: 'boolean', default: false } } })

await mkdir(folder, { recursive: true })
const sets = JSON.parse(await readFile(list, 'utf8'))
const fetched = existsSync(lock) ? JSON.parse(await readFile(lock, 'utf8')) : {}
const missing = sets.filter(set => force || !isFetched(set))
for (const set of missing) await fetchSet(set)
process.stdout.write(`${missing.length} sets downloaded, ${sets.length - missing.length} already present\n`)

function isFetched({ name, asset, resolution, maps = allMaps }) {
  return fetched[name] === `${asset} ${resolution}` && maps.every(map => existsSync(getTarget({ name, map })))
}

function getTarget({ name, map }) {
  return new URL(`${name}-${map}.jpg`, folder)
}

async function fetchSet({ name, asset, source, resolution, maps = allMaps }) {
  const load = loaders[source]
  if (!load) throw new Error(`${name}: unknown source ${source}`)
  const images = await load({ asset, resolution })
  for (const map of maps) await writeJpg({ target: getTarget({ name, map }), data: images[map] })
  fetched[name] = `${asset} ${resolution}`
  await writeFile(lock, `${JSON.stringify(fetched, null, 2)}\n`)
}

/** Write beside the target, then rename, so a stopped run leaves no half file */
async function writeJpg({ target, data }) {
  if (data.readUInt16BE(0) !== 0xffd8) throw new Error(`${target.pathname} is not a JPG`)
  const part = new URL(`${target.href}.part`)
  await writeFile(part, data)
  await rename(part, target)
}

async function loadPolyHaven({ asset, resolution }) {
  const files = JSON.parse(await download(`https://api.polyhaven.com/files/${asset}`))
  const [color, normal, rough] = await Promise.all(['Diffuse', 'nor_gl', 'Rough'].map(key => {
    const entry = files[key]?.[resolution]?.jpg
    if (!entry) throw new Error(`${asset} has no ${key} at ${resolution}`)
    return download(entry.url)
  }))
  return { color, normal, rough }
}

async function loadAmbientCg({ asset, resolution }) {
  const file = `${asset}_${resolution.toUpperCase()}-JPG`
  const zip = await download(`https://ambientcg.com/get?file=${file}.zip`)
  const [color, normal, rough] = await Promise.all(['Color', 'NormalGL', 'Roughness']
    .map(key => unzip({ zip, name: `${file}_${key}.jpg` })))
  return { color, normal, rough }
}

async function download(url) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(180_000) })
  if (!response.ok) throw new Error(`${response.status} for ${url}`)
  return Buffer.from(await response.arrayBuffer())
}

/** Read one file through the zip's central directory */
async function unzip({ zip, name }) {
  const end = zip.lastIndexOf(Buffer.from('PK\x05\x06', 'latin1'))
  if (end < 0) throw new Error(`No zip directory while looking for ${name}`)
  let at = zip.readUInt32LE(end + 16)
  for (let left = zip.readUInt16LE(end + 10); left > 0; left--) {
    const nameLength = zip.readUInt16LE(at + 28)
    if (zip.toString('utf8', at + 46, at + 46 + nameLength) === name) return readEntry({ zip, at })
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32)
  }
  throw new Error(`${name} is not in the zip`)
}

async function readEntry({ zip, at }) {
  const method = zip.readUInt16LE(at + 10)
  const local = zip.readUInt32LE(at + 42)
  const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
  const data = zip.subarray(start, start + zip.readUInt32LE(at + 20))
  if (method === 0) return data
  if (method === 8) return inflate(data)
  throw new Error(`Zip method ${method} is not supported`)
}
