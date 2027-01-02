import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'

const texts = ['.html', '.js', '.json', '.css', '.txt', '.svg', '.bin']
/** What no file of a page may hold; the matches themselves are never printed */
const patterns = {
  'exact coordinates': /(?:latitude|longitude|\blat|\blon)["'`]?\s*[:=]\s*["'`]?-?\d{1,3}\.\d{2,}/i,
  'number of a photo or of the map': /(?:commons|mapillary|kartaview|osm|openstreetmap|photo|way|node|relation)[ /#:=]+(?:[a-z]+[ /#:=]+)*\d{6,}/i,
  'number in the title': /<title>[^<]*\d[^<]*<\/title>/,
  'number in the title of place.json': /\btitle:\s*(["'`])(?:(?!\1).)*\d(?:(?!\1).)*\1,\s*centre:/,
  'number in the name of a view': /\bname:\s*(["'`])(?:(?!\1).)*\d(?:(?!\1).)*\1,\s*from:/,
}
/** Numbers of the map have at least six figures; no other whole number in the data is that large */
const smallestMapNumber = 100000
const remarks = ['note', 'notes', 'source', 'sure']
/** Words that the model shows: these stay */
const drawn = ['art', 'text', 'texts', 'plate', 'names', 'lines']

const folders = process.argv.slice(2)
if (folders.length === 0) throw new Error('Which page folders?')
const found = folders.flatMap(checkPage)
for (const line of new Set(found)) process.stdout.write(`${line}\n`)
if (found.length > 0) process.exit(1)
process.stdout.write(`No addresses beside the signs in ${folders.length} pages\n`)

function checkPage(folder) {
  if (!existsSync(join(folder, 'data/area.json')) || !existsSync(join(folder, 'index.html'))) return [`${folder}: no built page`]
  const paths = readdirSync(folder, { recursive: true }).map((path) => path.replaceAll('\\', '/')).filter((path) => statSync(join(folder, path)).isFile())
  const problems = paths.filter((path) => texts.some((kind) => path.replace(/\.gz$/, '').endsWith(kind))).flatMap((path) => checkFile({ folder, path }))
  return [...problems, ...checkHouses(readJson({ folder, path: 'data/area.json' })), ...checkSigns(readJson({ folder, path: 'data/signs.json' }))].map((problem) => `${folder}: ${problem}`)
}

function checkFile({ folder, path }) {
  const raw = readFileSync(join(folder, path))
  const text = (path.endsWith('.gz') ? gunzipSync(raw) : raw).toString('utf8')
  const problems = Object.entries(patterns).flatMap(([name, pattern]) => (pattern.test(text) ? [`${path}: ${name}`] : []))
  return path.endsWith('.json') ? [...problems, ...checkValue({ value: JSON.parse(text), at: path })] : problems
}

function checkValue({ value, at }) {
  if (typeof value === 'number') return Number.isInteger(value) && value >= smallestMapNumber ? [`${at}: number of the map`] : []
  if (typeof value === 'string') return /(?<![\da-f#])\d{6,}(?![\da-f])/i.test(value) ? [`${at}: long number in a text`] : []
  if (Array.isArray(value)) return value.flatMap((inner) => checkValue({ value: inner, at }))
  if (value === null || typeof value !== 'object') return []
  return Object.entries(value).filter(([key]) => !drawn.includes(key)).flatMap(([key, inner]) => (remarks.includes(key) ? [`${at}: ${key} of the bake`] : checkValue({ value: inner, at: `${at} ${/^\D+$/.test(key) ? key : ''}`.trim() })))
}

function checkHouses({ buildings, landmarks = [], street }) {
  return [
    ...buildings.flatMap(({ name, levels, village, landmark }, index) => (name && (levels < 3 || village || landmark || street.replaced.includes(index)) ? ['data/area.json: name of a house that no plate shows'] : [])),
    ...buildings.flatMap(({ part, landmark }) => (part || (landmark && !/^landmark-\d+$/.test(landmark)) ? ['data/area.json: part or landmark of a house has a name'] : [])),
    ...landmarks.flatMap(({ id, name }) => (name || !/^landmark-\d+$/.test(id) ? ['data/area.json: landmark has a name'] : [])),
  ]
}

function checkSigns({ walls, boards }) {
  return [...walls, ...boards].flatMap(({ id }) => (/^(wall|board)-\d+$/.test(id) ? [] : ['data/signs.json: sign has a name']))
}

function readJson({ folder, path }) {
  return JSON.parse(readFileSync(join(folder, path), 'utf8'))
}
