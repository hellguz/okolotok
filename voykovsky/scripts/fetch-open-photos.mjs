/** Download the picked openly licensed photos of Wikimedia Commons and iNaturalist; run: node scripts/fetch-open-photos.mjs [--survey] */
import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { parseArgs } from 'node:util'

const root = resolve(import.meta.dirname, '..')
const userAgent = 'open-photo-fetch/1.0 (generic research script)'
const commonsApi = 'https://commons.wikimedia.org/w/api.php'
const naturalistApi = 'https://api.inaturalist.org/v1/observations'
const area = { south: 55.814979, north: 55.819952, west: 37.497559, east: 37.507698 }
/** The area plus about 1 km, because only a few trees inside it are recorded */
const treeArea = { south: 55.806, north: 55.829, west: 37.4815, east: 37.524 }
/** Every other licence is refused: non-commercial, no derivatives, all rights reserved, unclear */
const openLicence = /^(cc0|pd|public domain|cc[ -]by([ -]sa)?([ -]\d\.\d.*)?)$/i

const { values } = parseArgs({
  options: {
    picks: { type: 'string', default: resolve(root, 'data/sources/open-photo-picks.json') },
    out: { type: 'string', default: resolve(root, 'data/sources/open-photos.json') },
    photos: { type: 'string', default: resolve(root, 'data/raw/open-photos') },
    survey: { type: 'boolean', default: false },
  },
})

const picks = JSON.parse(await readFile(values.picks, 'utf8'))
const previous = await readJsonIfThere(values.out)
const commons = await fetchCommonsPicks(picks.commons)
const naturalist = await fetchNaturalistPicks(picks.inaturalist)
const photos = [...naturalist, ...commons]
for (const photo of photos) await download(photo)

const survey = values.survey
  ? { date: new Date().toISOString().slice(0, 10), commons: await surveyCommons(picks.categories), inaturalist: await surveyNaturalist() }
  : previous?.survey
const about =
  'Openly licensed photos used as reference for v2. Files are in data/raw/open-photos/<file>. Credit the author, link the licence and say that changes were made. "located: false" means the photo has no coordinates.'
await writeFile(values.out, `${JSON.stringify({ about, area, survey, photos: photos.map(withoutUrl) }, undefined, 2)}\n`)
console.log(`${commons.length} Commons and ${naturalist.length} iNaturalist photos listed in ${values.out}`)

/** Commons pictures by page id, with the licence as it is today */
async function fetchCommonsPicks(list) {
  const pages = []
  for (let start = 0; start < list.length; start += 50) {
    const pageids = list.slice(start, start + 50).map(pick => pick.id).join('|')
    const data = await askCommons({ pageids, prop: 'imageinfo|coordinates', colimit: '500', iiprop: 'url|extmetadata', iiurlwidth: '1280' })
    pages.push(...Object.values(data.query.pages))
  }
  return list.map(pick => commonsPhoto(pick, pages.find(page => page.pageid === pick.id)))
}

function commonsPhoto(pick, page) {
  const info = page?.imageinfo?.[0]
  if (!info) throw new Error(`Commons page ${pick.id} (${pick.title}) has no picture any more: take it out of the picks`)
  const licence = info.extmetadata.LicenseShortName?.value ?? 'unknown'
  if (!openLicence.test(licence)) throw new Error(`Commons page ${pick.id} (${pick.title}) has the licence "${licence}": take it out of the picks`)
  const position = page.coordinates?.[0]
  return {
    key: `commons-${pick.id}`,
    source: 'Wikimedia Commons',
    id: pick.id,
    title: page.title.replace(/^File:/, ''),
    page: info.descriptionurl,
    author: plainText(info.extmetadata.Artist?.value),
    licence,
    licenceUrl: info.extmetadata.LicenseUrl?.value || null,
    date: plainText(info.extmetadata.DateTimeOriginal?.value),
    located: Boolean(position),
    lat: position?.lat ?? null,
    lon: position?.lon ?? null,
    subject: pick.subject,
    file: `commons/${pick.id}.jpg`,
    url: info.thumburl ?? info.url,
  }
}

/** iNaturalist photos; the licence of each photo counts, not the licence of its observation */
async function fetchNaturalistPicks(list) {
  const ids = [...new Set(list.map(pick => pick.observation))]
  const observations = []
  for (let start = 0; start < ids.length; start += 30) {
    const data = await askJson(`${naturalistApi}/${ids.slice(start, start + 30).join(',')}`)
    observations.push(...data.results)
    await wait(1500)
  }
  return list.map(pick => naturalistPhoto(pick, observations.find(observation => observation.id === pick.observation)))
}

function naturalistPhoto(pick, observation) {
  const photo = observation?.photos.find(item => item.id === pick.photo)
  if (!photo) throw new Error(`iNaturalist photo ${pick.photo} is gone: take it out of the picks`)
  if (!openLicence.test(photo.license_code ?? '')) throw new Error(`iNaturalist photo ${pick.photo} has the licence "${photo.license_code}": take it out of the picks`)
  const [lat, lon] = observation.location.split(',').map(Number)
  const extension = new URL(photo.url).pathname.split('.').pop()
  return {
    key: `inat-${photo.id}`,
    source: 'iNaturalist',
    id: photo.id,
    title: observation.taxon.name,
    page: `https://www.inaturalist.org/observations/${observation.id}`,
    author: observation.user.name || observation.user.login,
    attribution: photo.attribution,
    licence: naturalistLicence(photo.license_code),
    licenceUrl: naturalistLicenceUrl(photo.license_code),
    observationLicence: observation.license_code,
    date: observation.observed_on,
    located: true,
    lat,
    lon,
    accuracy: observation.positional_accuracy,
    subject: pick.subject,
    file: `inaturalist/${photo.id}.${extension}`,
    url: `https://inaturalist-open-data.s3.amazonaws.com/photos/${photo.id}/large.${extension}`,
  }
}

async function download(photo) {
  const file = resolve(values.photos, photo.file)
  if (await isThere(file)) return
  const response = await fetchPatiently(photo.url)
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, Buffer.from(await response.arrayBuffer()))
  // Commons stops a faster reader for ten minutes
  await wait(photo.source === 'iNaturalist' ? 1000 : 5000)
}

/** Count what Commons holds around the area by licence: 16 circles of 150 m plus the categories, two levels deep */
async function surveyCommons(categories) {
  const titles = new Set()
  for (const { lat, lon } of gridPoints()) {
    const data = await askCommons({ list: 'geosearch', gscoord: `${lat}|${lon}`, gsradius: '150', gsnamespace: '6', gslimit: '500' })
    data.query.geosearch.forEach(item => titles.add(item.title))
  }
  const seen = new Set(categories)
  let level = categories
  for (let depth = 0; depth < 3 && level.length; depth++) {
    const members = []
    for (const category of level) members.push(...(await categoryMembers(category)))
    members.filter(item => item.ns === 6).forEach(item => titles.add(item.title))
    level = members.filter(item => item.ns === 14).map(item => item.title.replace(/^Category:/, '')).filter(name => !seen.has(name))
    level.forEach(name => seen.add(name))
  }
  const licences = []
  const list = [...titles]
  for (let start = 0; start < list.length; start += 50) {
    const data = await askCommons({ titles: list.slice(start, start + 50).join('|'), prop: 'imageinfo', iiprop: 'extmetadata' })
    licences.push(...Object.values(data.query.pages).map(page => page.imageinfo?.[0].extmetadata.LicenseShortName?.value ?? 'unknown'))
  }
  return { files: list.length, licences: count(licences) }
}

async function categoryMembers(category) {
  const members = []
  let next = {}
  while (next) {
    const data = await askCommons({ list: 'categorymembers', cmtitle: `Category:${category}`, cmtype: 'subcat|file', cmlimit: '500', ...next })
    members.push(...data.query.categorymembers)
    next = data.continue
  }
  return members
}

/** Count the plant observations around the area by licence */
async function surveyNaturalist() {
  const observations = []
  let total = Infinity
  for (let page = 1; observations.length < total; page++) {
    const data = await askJson(
      `${naturalistApi}?nelat=${treeArea.north}&nelng=${treeArea.east}&swlat=${treeArea.south}&swlng=${treeArea.west}&iconic_taxa=Plantae&per_page=200&page=${page}`,
    )
    if (!data.results.length) break
    observations.push(...data.results)
    total = data.total_results
    await wait(1500)
  }
  const inside = observations.filter(isInside)
  return {
    plantObservations: observations.length,
    licences: count(observations.map(item => item.license_code ?? 'all rights reserved')),
    insideArea: inside.length,
    insideAreaLicences: count(inside.map(item => item.license_code ?? 'all rights reserved')),
  }
}

function isInside(observation) {
  const [lat, lon] = observation.location.split(',').map(Number)
  return lat >= area.south && lat <= area.north && lon >= area.west && lon <= area.east
}

function gridPoints() {
  const steps = [0.125, 0.375, 0.625, 0.875]
  return steps.flatMap(row =>
    steps.map(column => ({ lat: area.south + (area.north - area.south) * row, lon: area.west + (area.east - area.west) * column })),
  )
}

/** One Commons query at a time, waiting while the servers are busy */
async function askCommons(query) {
  const body = new URLSearchParams({ action: 'query', format: 'json', maxlag: '5', ...query })
  for (let attempt = 0; attempt < 9; attempt++) {
    const response = await fetchPatiently(commonsApi, { method: 'POST', body })
    const data = await response.json()
    await wait(1500)
    if (!data.error) return data
    if (data.error.code !== 'maxlag') throw new Error(`Commons answered ${data.error.code}: ${data.error.info}`)
    await wait(Math.min(5 * 2 ** attempt, 120) * 1000)
  }
  throw new Error('Commons stayed busy: try again later')
}

async function askJson(url) {
  const response = await fetchPatiently(url)
  return response.json()
}

async function fetchPatiently(url, options = {}) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const response = await fetch(url, { ...options, headers: { 'User-Agent': userAgent } })
    if (response.ok) return response
    if (response.status !== 429 && response.status !== 503) throw new Error(`${url} answered ${response.status}`)
    const asked = Number(response.headers.get('retry-after')) || 0
    if (asked > 900) throw new Error(`${url} asks to wait ${asked} s: run the script again later`)
    await wait(Math.max(5 * 2 ** attempt, asked) * 1000)
  }
  throw new Error(`${url} stayed busy: try again later`)
}

function naturalistLicence(code) {
  if (code === 'cc0') return 'CC0 1.0'
  return `${code.replace('cc-', 'CC ').toUpperCase()} 4.0`
}

function naturalistLicenceUrl(code) {
  if (code === 'cc0') return 'https://creativecommons.org/publicdomain/zero/1.0/'
  return `https://creativecommons.org/licenses/${code.replace('cc-', '')}/4.0/`
}

function plainText(html = '') {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function count(items) {
  const counts = {}
  items.forEach(item => {
    counts[item] = (counts[item] ?? 0) + 1
  })
  return counts
}

function withoutUrl({ url, ...photo }) {
  return photo
}

async function isThere(file) {
  try {
    await access(file)
    return true
  } catch {
    return false
  }
}

async function readJsonIfThere(file) {
  if (!(await isThere(file))) return undefined
  return JSON.parse(await readFile(file, 'utf8'))
}
