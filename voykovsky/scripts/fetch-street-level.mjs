/** Collect openly licensed street-level photos of the area into data/raw/street/<source>/ and describe them in data/sources/street-level.json.
 * Run: node scripts/fetch-street-level.mjs [--reselect]. A second run only fetches what is missing; --reselect queries and picks again. */
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { loadEnvFile } from 'node:process'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const area = { west: 37.497559, south: 55.814979, east: 37.507698, north: 55.819952 }
/** Photos just outside look in, so the search reaches about 60 m further */
const bounds = { west: 37.4965, south: 55.8144, east: 37.5087, north: 55.8205 }
const tileZoom = 14
const metresPerDegree = { x: 111_320 * Math.cos((area.south + area.north) / 2 * Math.PI / 180), y: 111_320 }
const raw = new URL('../data/raw/street/', import.meta.url)
const listFile = new URL('../data/sources/street-level.json', import.meta.url)
const userAgent = { 'User-Agent': 'street-photo-fetch/1.0' }
const deadline = AbortSignal.timeout(9 * 60_000)
const shareAlike = { licence: 'CC BY-SA 4.0', licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/' }
/** Only licences that allow changes and commercial use */
const openLicences = /^(CC0-1\.0|PDDL-1\.0|etalab-2\.0|CC-BY-\d\.\d|CC-BY-SA-\d\.\d)$/i
const { values: { reselect } } = parseArgs({ options: { reselect: { type: 'boolean', default: false } } })

loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)))
const token = process.env.MAPILLARY_TOKEN
if (!token) throw new Error('MAPILLARY_TOKEN is missing in .env')

const sources = {
  mapillary: { index: indexMapillary, pick: pickMapillary, fetch: fetchMapillary, parallel: 16 },
  kartaview: { index: indexKartaview, pick: pickAll, fetch: fetchKartaview, parallel: 3 },
  mapilio: { index: indexMapilio, pick: pickAll, fetch: fetchMapilio, parallel: 3 },
  panoramax: { index: indexPanoramax, pick: pickAll, fetch: fetchPanoramax, parallel: 3 },
}
const saved = existsSync(listFile) ? JSON.parse(await readFile(listFile, 'utf8')) : { photos: [] }
const summary = {}
const photos = []
for (const [source, { index, pick, fetch: fetchOne, parallel }] of Object.entries(sources)) {
  const folder = new URL(`${source}/`, raw)
  await mkdir(folder, { recursive: true })
  const images = await loadIndex(new URL('index.json', folder), index)
  const picks = await loadPicks(new URL('picks.json', folder), images, pick)
  const results = await inParallel(picks, parallel, image => describe({ source, folder, image, fetchOne }))
  const kept = results.filter(({ value }) => value?.id).map(({ value }) => value)
  const failures = results.filter(({ status }) => status === 'rejected').map(({ reason }) => String(reason?.message ?? reason))
  photos.push(...kept)
  summary[source] = { inArea: images.filter(isInArea).length, inSearchBox: images.length, picked: picks.length, saved: kept.length, unavailable: results.filter(({ value }) => value === 'gone').length }
  console.log(source, JSON.stringify(summary[source]), failures.length ? `${failures.length} failed: ${[...new Set(failures)].slice(0, 3).join(' | ')}` : '')
  if (failures.length) process.exitCode = 1
}
await mkdir(new URL('./', listFile), { recursive: true })
await writeFile(listFile, JSON.stringify({ area, checked: new Date().toISOString().slice(0, 10), summary, photos }, null, 1))
console.log(`${photos.length} photos described in data/sources/street-level.json`)

async function loadIndex(file, index) {
  if (!reselect && existsSync(file)) return JSON.parse(await readFile(file, 'utf8'))
  const images = await index()
  await writeFile(file, JSON.stringify(images))
  return images
}

/** Picks are kept, so a rerun fetches the same photos. Extra ids can be added by hand to extra.json beside them. */
async function loadPicks(file, images, pick) {
  const extraFile = new URL('extra.json', file)
  const extra = existsSync(extraFile) ? JSON.parse(await readFile(extraFile, 'utf8')) : []
  const known = !reselect && existsSync(file)
  const picks = known ? JSON.parse(await readFile(file, 'utf8')) : await pick(images)
  if (!known) await writeFile(file, JSON.stringify(picks))
  const wanted = new Map(picks.map(image => [image.id, image]))
  for (const image of images) if (extra.includes(image.id)) wanted.set(image.id, { ...image, large: true })
  return [...wanted.values()]
}

/** Entries already in the list are reused when their file is there */
async function describe({ source, folder, image, fetchOne }) {
  const target = new URL(`${image.id}.jpg`, folder)
  const before = saved.photos.find(photo => photo.source === source && photo.id === image.id)
  if (before && existsSync(target) && (before.large || !image.large)) return before
  const entry = await fetchOne(image, target)
  return entry === 'gone' ? entry : { source, id: image.id, ...entry }
}

function isInArea({ lon, lat }) { return lon > area.west && lon < area.east && lat > area.south && lat < area.north }

function pickAll(images) { return images.filter(isInArea) }

// ---------- Mapillary: coverage from vector tiles, author and camera pose from the graph API

async function indexMapillary() {
  const [left, top] = toTile(bounds.west, bounds.north)
  const [right, bottom] = toTile(bounds.east, bounds.south)
  const tiles = []
  for (let x = Math.floor(left); x <= right; x++) for (let y = Math.floor(top); y <= bottom; y++) tiles.push({ x, y })
  const found = await inParallel(tiles, 4, fetchTile)
  const broken = found.find(({ status }) => status === 'rejected')
  if (broken) throw broken.reason
  const inside = found.flatMap(({ value }) => value).filter(({ lon, lat }) => lon > bounds.west && lon < bounds.east && lat > bounds.south && lat < bounds.north)
  return [...new Map(inside.map(image => [image.id, image])).values()]
}

function toTile(lon, lat) {
  const scale = 2 ** tileZoom
  return [(lon + 180) / 360 * scale, (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * scale]
}

/** This host takes the token only as a query parameter, so never log the url */
async function fetchTile({ x, y }) {
  const response = await request(`https://tiles.mapillary.com/maps/vtp/mly1_public/2/${tileZoom}/${x}/${y}?access_token=${encodeURIComponent(token)}`)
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
  const scale = 2 ** tileZoom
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

/** Everything the notes cite, all panoramas and recent photos, the best views of every wall, and a thin net over the ground */
async function pickMapillary(images) {
  const cited = new Set(await loadCited())
  const { buildings } = JSON.parse(await readFile(new URL('../public/data/area.json', import.meta.url), 'utf8'))
  const placed = images.map(place)
  const large = placed.filter(image => cited.has(image.id) || isInArea(image) && image.pano || isRecent(image))
  const picks = [...large, ...pickWallViews(placed, buildings)].map(image => ({ ...image, large: true }))
  const taken = new Set(picks.map(({ id }) => id))
  const all = [...picks, ...pickGround(placed).filter(({ id }) => !taken.has(id))]
  return [...new Map(all.map(image => [image.id, image])).values()]
}

async function loadCited() {
  const file = new URL('../data/reference/facades.json', import.meta.url)
  const { buildings } = JSON.parse(await readFile(file, 'utf8'))
  return Object.values(buildings).flatMap(({ photos: ids }) => ids)
}

/** Metres from the middle of the area, x to the east and z to the south, as in bake-area.py */
function place(image) {
  return {
    ...image,
    x: (image.lon - (area.west + area.east) / 2) * metresPerDegree.x,
    z: ((area.south + area.north) / 2 - image.lat) * metresPerDegree.y,
  }
}

function isRecent({ date }) { return date >= '2021-10' }

/** The best two photos, of different drives, for every 25 m of wall */
function pickWallViews(images, buildings) {
  const walls = buildings.flatMap(toWalls)
  const views = walls.filter(({ length }) => length >= 8).flatMap(splitWall)
  return views.flatMap(view => {
    const ranked = images.map(image => ({ image, score: scoreView(view, image) })).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score)
    const best = []
    for (const { image } of ranked) {
      if (best.some(({ sequence }) => sequence === image.sequence) || isBlocked(image, view, walls)) continue
      best.push(image)
      if (best.length === 2) break
    }
    return best
  })
}

function toWalls({ id, rings }) {
  const [{ points }] = rings
  const turn = Math.sign(points.reduce((sum, [x, z], index) => {
    const [nextX, nextZ] = points[(index + 1) % points.length]
    return sum + x * nextZ - nextX * z
  }, 0))
  return points.map(([x, z], index) => {
    const [endX, endZ] = points[(index + 1) % points.length]
    const length = Math.hypot(endX - x, endZ - z)
    return { building: id, x, z, endX, endZ, length, outX: (endZ - z) / length * turn, outZ: (x - endX) / length * turn }
  })
}

function splitWall(wall) {
  const parts = Math.max(1, Math.round(wall.length / 25))
  return Array.from({ length: parts }, (_, index) => {
    const along = (index + .5) / parts
    return { ...wall, midX: wall.x + (wall.endX - wall.x) * along, midZ: wall.z + (wall.endZ - wall.z) * along }
  })
}

/** Above 0 when the camera stands in front of the wall and points at it */
function scoreView({ midX, midZ, outX, outZ }, { x, z, angle, pano, quality, date }) {
  const dx = midX - x
  const dz = midZ - z
  const distance = Math.hypot(dx, dz)
  if (distance < 8 || distance > 75) return 0
  const frontal = -(dx * outX + dz * outZ) / distance
  if (frontal < .45) return 0
  const heading = Math.atan2(dx, -dz) * 180 / Math.PI
  const off = Math.abs((heading - angle + 540) % 360 - 180)
  if (!pano && off > 38) return 0
  const month = Number(date.slice(5, 7))
  const leafless = month < 5 || month > 10 ? .25 : 0
  return frontal + (quality ?? 0) * .5 + leafless + (isRecent({ date }) ? .5 : 0) - off / 150 - Math.abs(distance - 28) / 90
}

function isBlocked({ x, z }, { midX, midZ, outX, outZ }, walls) {
  const targetX = midX + outX * .5
  const targetZ = midZ + outZ * .5
  return walls.some(wall => cross(x, z, targetX, targetZ, wall))
}

function cross(ax, az, bx, bz, { x, z, endX, endZ }) {
  const first = side(ax, az, bx, bz, x, z) * side(ax, az, bx, bz, endX, endZ)
  return first < 0 && side(x, z, endX, endZ, ax, az) * side(x, z, endX, endZ, bx, bz) < 0
}

function side(ax, az, bx, bz, x, z) { return (bx - ax) * (z - az) - (bz - az) * (x - ax) }

/** One photo per 20 m and quarter turn, for the ground and what stands on it */
function pickGround(images) {
  const seen = new Set()
  const ranked = images.filter(image => isInArea(image) && !image.pano).sort((a, b) => rateGround(b) - rateGround(a))
  return ranked.filter(({ x, z, angle }) => {
    const key = [Math.round(x / 20), Math.round(z / 20), Math.round(angle / 90) % 4].join()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** Cameras without a set clock report years before 2015; those come last */
function rateGround({ quality, date }) {
  const year = Number(date.slice(0, 4))
  return (quality ?? 0) + (year < 2015 ? -1 : (year - 2015) * .06)
}

async function fetchMapillary(image, target) {
  const size = image.large ? 'thumb_2048_url' : 'thumb_1024_url'
  const fields = `${size},creator,captured_at,compass_angle,computed_compass_angle,computed_rotation,computed_geometry,geometry,camera_type,camera_parameters,is_pano,width,height,sequence`
  const reply = await request(`https://graph.mapillary.com/${image.id}?fields=${fields}`, [400])
  // the tiles still list some deleted images; those answer with 400
  if (reply.status === 400) return 'gone'
  const data = await reply.json()
  // the photo link is already signed, so the token is not sent to the file host
  await download(data[size], target)
  const [lon, lat] = (data.computed_geometry ?? data.geometry).coordinates
  return {
    page: `https://www.mapillary.com/app/?pKey=${image.id}`, author: data.creator?.username ?? 'Mapillary contributor', ...shareAlike,
    date: new Date(data.captured_at).toISOString().slice(0, 10), lat, lon, heading: data.computed_compass_angle ?? data.compass_angle,
    pano: data.is_pano, width: data.width, height: data.height, large: Boolean(image.large), sequence: data.sequence,
    camera: { type: data.camera_type, parameters: data.camera_parameters, rotation: data.computed_rotation },
  }
}

// ---------- KartaView: a search returns only some photos of a drive, so drives are found first and then listed in full

async function indexKartaview() {
  const drives = new Set()
  for (let lat = area.south; lat <= area.north; lat += .0008) for (let lon = area.west; lon <= area.east; lon += .0014) {
    for (const { sequenceId } of await askKartaview(`photo/?lat=${lat.toFixed(5)}&lng=${lon.toFixed(5)}&radius=90&itemsPerPage=150`)) drives.add(sequenceId)
  }
  const images = []
  for (const id of drives) images.push(...await listDrive(id))
  return images.filter(({ lon, lat }) => lon > bounds.west && lon < bounds.east && lat > bounds.south && lat < bounds.north)
}

async function listDrive(id) {
  const { user } = await askKartaview(`sequence/${id}?join=user`)
  const images = []
  for (let page = 1; ; page++) {
    const found = await askKartaview(`photo/?sequenceId=${id}&itemsPerPage=150&page=${page}`)
    images.push(...found.filter(({ visibility, status }) => visibility === 'public' && status === 'active').map(photo => ({
      id: photo.id, lat: Number(photo.lat), lon: Number(photo.lng), angle: Number(photo.heading), date: (photo.shotDate ?? photo.dateAdded).slice(0, 10),
      pano: photo.projection !== 'PLANE', url: photo.imageProcUrl, author: user?.username ?? 'KartaView contributor', sequence: id, index: photo.sequenceIndex,
      width: Number(photo.width), height: Number(photo.height),
    })))
    if (found.length < 150) return images
  }
}

async function askKartaview(path) {
  const response = await request(`https://api.kartaview.org/2.0/${path}`)
  return (await response.json()).result.data ?? []
}

async function fetchKartaview({ url, author, date, lat, lon, angle, pano, sequence, index, width, height }, target) {
  // the oldest drives sit on a file server that no longer answers
  if (await download(url, target, [500, 404]) === 'gone') return 'gone'
  return { page: `https://kartaview.org/details/${sequence}/${index}/track-info`, author, ...shareAlike, date, lat, lon, heading: angle, pano, width, height, large: true, sequence }
}

// ---------- Mapilio: the keyless public services named in the reference of its Viewer SDK

async function indexMapilio() {
  const box = [area.west, area.south, area.east, area.north].join()
  const response = await request(`https://geo.mapilio.com/mapilio/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=mapilio:map_points&outputFormat=application/json&CQL_FILTER=${encodeURIComponent(`BBOX(geom,${box})`)}`)
  const { features } = await response.json()
  return features.map(({ geometry: { coordinates: [lon, lat] }, properties }) => ({ id: String(properties.id), lon, lat, properties }))
}

/** None in the area when this was written, so the download is not built until there is something to test it on */
function fetchMapilio() { throw new Error('Mapilio now has photos here: check their licence and add the download') }

// ---------- Panoramax: the federated catalogue; every picture states its licence

async function indexPanoramax() {
  const box = [area.west, area.south, area.east, area.north].join()
  const response = await request(`https://api.panoramax.xyz/api/search?bbox=${box}&limit=1000`)
  const { features } = await response.json()
  return features.filter(({ properties }) => openLicences.test(properties.license)).map(({ id, geometry: { coordinates: [lon, lat] }, properties, assets, providers }) => ({
    id, lon, lat, angle: properties['view:azimuth'], date: properties.datetime.slice(0, 10), licence: properties.license,
    author: providers?.at(-1)?.name ?? 'Panoramax contributor', pano: properties['pers:interior_orientation']?.field_of_view === 360, url: assets.sd.href,
  }))
}

async function fetchPanoramax({ id, url, lon, lat, angle, date, licence, author, pano }, target) {
  await download(url, target)
  return { page: `https://api.panoramax.xyz/#focus=pic&pic=${id}`, author, licence, licenceUrl: `https://spdx.org/licenses/${licence}.html`, date, lat, lon, heading: angle, pano, large: true }
}

// ---------- shared

async function download(url, target, missing = []) {
  const response = await fetch(url, { headers: userAgent, signal: deadline })
  if (missing.includes(response.status)) return 'gone'
  if (!response.ok) throw new Error(`Photo download: HTTP ${response.status}`)
  const partial = new URL(`${target.href}.part`)
  await writeFile(partial, Buffer.from(await response.arrayBuffer()))
  await rename(partial, target)
}

/** The token goes to Mapillary's own hosts only */
async function request(url, accepted = []) {
  const isMapillary = new URL(url).hostname.endsWith('.mapillary.com')
  const headers = isMapillary ? { ...userAgent, Authorization: `OAuth ${token}` } : userAgent
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, { headers, signal: deadline })
    if (response.ok || accepted.includes(response.status)) return response
    if (attempt === 2 || response.status < 429) throw new Error(`${new URL(url).hostname}: HTTP ${response.status}`)
    await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1)))
  }
}

async function inParallel(items, parallel, task) {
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
