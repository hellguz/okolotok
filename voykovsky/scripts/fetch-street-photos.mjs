/** Download Mapillary street photos of the area into data/raw/street; run: node scripts/fetch-street-photos.mjs */
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { loadEnvFile } from 'node:process'

const bounds = { west: 37.4965, south: 55.8144, east: 37.5087, north: 55.8205 }
const zoom = 14
const parallel = 24
/** Dashcams passed here daily; the best photo per spacing and heading, in and out of summer, is enough */
const spacing = 24
const headingStep = 45
const deadline = AbortSignal.timeout(70_000)
const folder = new URL('../data/raw/street/', import.meta.url)

loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)))
const token = process.env.MAPILLARY_TOKEN
if (!token) throw new Error('MAPILLARY_TOKEN is missing in .env')
const headers = { Authorization: `OAuth ${token}`, 'User-Agent': 'street-photo-fetch/1.0' }

await mkdir(new URL('photos/', folder), { recursive: true })
const records = await loadRecords()
const picked = [...new Map([...await loadReferenced(records), ...thin(records)].map(image => [image.id, image])).values()]
console.log(`${records.length} images in the area, ${picked.length} after thinning`)
const results = await inParallel(picked, fetchPhoto)
const gone = results.filter(result => result.value === 'gone')
const failed = results.filter(result => result.status === 'rejected')
console.log(`${results.length - failed.length - gone.length} photos on disk, ${gone.length} no longer on Mapillary, ${failed.length} failed`)
if (failed.length) {
  console.log([...new Set(failed.map(result => String(result.reason?.message ?? result.reason)))].slice(0, 5).join('\n'))
  process.exitCode = 1
}

/** Uses the saved metadata when there is any; delete images.json to query again */
async function loadRecords() {
  const target = new URL('images.json', folder)
  if (existsSync(target)) return JSON.parse(await readFile(target, 'utf8'))
  const [left, top] = toTile(bounds.west, bounds.north)
  const [right, bottom] = toTile(bounds.east, bounds.south)
  const tiles = []
  for (let x = Math.floor(left); x <= right; x++) for (let y = Math.floor(top); y <= bottom; y++) tiles.push({ x, y })
  const found = (await inParallel(tiles, fetchTile)).flatMap(result => {
    if (result.status === 'rejected') throw result.reason
    return result.value
  })
  const inside = found.filter(({ lon, lat }) => lon > bounds.west && lon < bounds.east && lat > bounds.south && lat < bounds.north)
  const unique = [...new Map(inside.map(image => [image.id, image])).values()]
  await writeFile(target, JSON.stringify(unique))
  return unique
}

function toTile(lon, lat) {
  const scale = 2 ** zoom
  return [(lon + 180) / 360 * scale, (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * scale]
}

/** Vector tiles list every image; the images endpoint gives up on streets this densely photographed.
 * This host takes the token only as a query parameter, so never log the url. */
async function fetchTile({ x, y }) {
  const response = await request(`https://tiles.mapillary.com/maps/vtp/mly1_public/2/${zoom}/${x}/${y}?access_token=${encodeURIComponent(token)}`)
  const layers = readFields(Buffer.from(await response.arrayBuffer())).filter(({ field }) => field === 3).map(({ value }) => readFields(value))
  const layer = layers.find(entries => entries.some(({ field, value }) => field === 1 && value.toString() === 'image'))
  if (!layer) return []
  const keys = layer.filter(({ field }) => field === 3).map(({ value }) => value.toString())
  const values = layer.filter(({ field }) => field === 4).map(({ value }) => readValue(value))
  const extent = layer.find(({ field }) => field === 5)?.value ?? 4096
  return layer.filter(({ field }) => field === 2).map(({ value }) => {
    const feature = readFields(value)
    const tags = readVarints(feature.find(({ field }) => field === 2).value)
    const [, dx, dy] = readVarints(feature.find(({ field }) => field === 4).value)
    const entries = Array.from({ length: tags.length / 2 }, (_, index) => [keys[tags[index * 2]], values[tags[index * 2 + 1]]])
    return toRecord(Object.fromEntries(entries), x + unZigzag(dx) / extent, y + unZigzag(dy) / extent)
  })
}

function toRecord(image, x, y) {
  const scale = 2 ** zoom
  return {
    id: String(image.id), lon: x / scale * 360 - 180, lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / scale))) * 180 / Math.PI,
    angle: image.compass_angle, date: new Date(image.captured_at).toISOString().slice(0, 10),
    pano: image.is_pano, quality: image.quality_score, sequence: image.sequence_id,
  }
}

/** Minimal protobuf reader: enough for the points in a vector tile */
function readFields(buffer) {
  const entries = []
  const cursor = { at: 0 }
  while (cursor.at < buffer.length) {
    const tag = readVarint(buffer, cursor)
    const type = tag & 7
    if (type === 0) { entries.push({ field: tag >> 3, value: readVarint(buffer, cursor) }); continue }
    if (type !== 1 && type !== 2 && type !== 5) throw new Error(`Unexpected wire type ${type} in the vector tile`)
    const length = type === 2 ? readVarint(buffer, cursor) : type === 1 ? 8 : 4
    entries.push({ field: tag >> 3, value: buffer.subarray(cursor.at, cursor.at + length) })
    cursor.at += length
  }
  return entries
}

function readVarint(buffer, cursor) {
  let value = 0
  let factor = 1
  for (;;) {
    const byte = buffer[cursor.at++]
    value += (byte & 127) * factor
    if (byte < 128) return value
    factor *= 128
  }
}

function readVarints(buffer) {
  const cursor = { at: 0 }
  const values = []
  while (cursor.at < buffer.length) values.push(readVarint(buffer, cursor))
  return values
}

function readValue(buffer) {
  const [{ field, value }] = readFields(buffer)
  if (field === 1) return value.toString()
  if (field === 2) return value.readFloatLE()
  if (field === 3) return value.readDoubleLE()
  if (field === 6) return unZigzag(value)
  return field === 7 ? Boolean(value) : value
}

function unZigzag(value) { return value % 2 ? -(value + 1) / 2 : value / 2 }

function thin(images) {
  const seen = new Set()
  return images.toSorted((a, b) => (b.quality ?? 0) - (a.quality ?? 0)).filter(({ lon, lat, angle, date, pano }) => {
    const x = Math.round(lon * 62_560 / spacing)
    const y = Math.round(lat * 111_320 / spacing)
    const month = Number(date.slice(5, 7))
    const season = month > 4 && month < 10 ? 'summer' : 'other'
    const key = [x, y, pano ? 'pano' : Math.round(angle / headingStep) % (360 / headingStep), season].join()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** Photos the facade notes rely on are always fetched, and first */
async function loadReferenced(images) {
  const facades = new URL('../data/reference/facades.json', import.meta.url)
  if (!existsSync(facades)) return []
  const ids = new Set(Object.values(JSON.parse(await readFile(facades, 'utf8')).buildings).flatMap(({ photos }) => photos))
  return images.filter(({ id }) => ids.has(id))
}

async function fetchPhoto({ id, pano }) {
  const target = new URL(`photos/${id}.jpg`, folder)
  if (existsSync(target)) return
  const size = pano ? 'thumb_2048_url' : 'thumb_1024_url'
  const reply = await request(`https://graph.mapillary.com/${id}?fields=${size}`, [400])
  // the tiles still list some deleted images; those answer with 400
  if (reply.status === 400) return 'gone'
  const image = await reply.json()
  // the photo link is already signed, so the token is not sent to the file host
  const response = await fetch(image[size], { headers: { 'User-Agent': headers['User-Agent'] }, signal: deadline })
  if (!response.ok) throw new Error(`Photo download: HTTP ${response.status}`)
  const partial = new URL(`photos/${id}.part`, folder)
  await writeFile(partial, Buffer.from(await response.arrayBuffer()))
  await rename(partial, target)
}

async function request(url, accepted = []) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, { headers, signal: deadline })
    if (response.ok || accepted.includes(response.status)) return response
    if (attempt === 2 || response.status < 429) throw new Error(`Mapillary API: HTTP ${response.status}`)
    await new Promise(resolve => setTimeout(resolve, 800 * (attempt + 1)))
  }
}

async function inParallel(items, task) {
  const results = new Array(items.length)
  let next = 0
  await Promise.all(Array.from({ length: Math.min(parallel, items.length) }, async () => {
    while (next < items.length) {
      const index = next++
      results[index] = await task(items[index]).then(
        value => ({ status: 'fulfilled', value }), reason => ({ status: 'rejected', reason }))
    }
  }))
  return results
}
