import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** Notes of the bakes, which the app never reads */
const remarks = ['note', 'notes', 'source', 'sure']

/** Takes out of a built page what leads from a house to its entry in the map: numbers of the map, names that nothing draws, ids of landmarks and notes. Runs before the houses are cooked; only places with hidesAddresses in place.json */
export function hideAddresses(folder) {
  const area = readData({ folder, name: 'area' })
  const signs = readData({ folder, name: 'signs' })
  const numbers = numberAnew(area.buildings.map(({ id }) => id))
  const landmarks = new Map((area.landmarks ?? []).map(({ id }, i) => [id, `landmark-${i + 1}`]))
  for (const [index, building] of area.buildings.entries()) {
    if (!isNameDrawn({ area, building, index })) building.name = ''
    building.id = find({ map: numbers, key: building.id })
    building.part = ''
    if (building.landmark) building.landmark = find({ map: landmarks, key: building.landmark })
  }
  for (const landmark of area.landmarks ?? []) Object.assign(landmark, { id: find({ map: landmarks, key: landmark.id }), name: '' })
  for (const sign of [signs.walls, signs.fronts, signs.mansards].flat()) sign.building = String(find({ map: numbers, key: Number(sign.building) }))
  for (const [i, sign] of signs.walls.entries()) sign.id = `wall-${i + 1}`
  for (const [i, board] of signs.boards.entries()) board.id = `board-${i + 1}`
  writeData({ folder, name: 'area', data: withoutRemarks(area) })
  writeData({ folder, name: 'signs', data: withoutRemarks(signs) })
}

/** What the scripts of the page may know of place.json: the middle to a tenth of a degree, which is enough for the sun, and nothing that only the bakes read */
export function hidePlace({ railway, hidesAddresses, ...data }) {
  const { latitude, longitude } = data.centre
  return withoutRemarks({ ...data, centre: { latitude: Number(latitude.toFixed(1)), longitude: Number(longitude.toFixed(1)) } })
}

/** Only tall houses that are not landmarks have a plate with their name, see src/world/add-address-plate.ts */
export function isNameDrawn({ area, building: { name, levels, village, landmark }, index }) {
  return Boolean(name) && levels > 2 && !village && !landmark && !area.street.replaced.includes(index)
}

/** Small numbers in an order that says nothing about the old ones, the same in every build; parts of one house keep one number */
function numberAnew(ids) {
  const mixed = [...new Set(ids)].map((id) => ({ id, rank: createHash('sha256').update(`house ${id}`).digest('hex') })).sort((a, b) => (a.rank < b.rank ? -1 : 1))
  return new Map(mixed.map(({ id }, i) => [id, i + 1]))
}

function find({ map, key }) {
  const found = map.get(key)
  if (found === undefined) throw new Error('A sign or house points to something that area.json does not hold')
  return found
}

function withoutRemarks(value) {
  if (Array.isArray(value)) return value.map(withoutRemarks)
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(Object.entries(value).filter(([key]) => !remarks.includes(key)).map(([key, inner]) => [key, withoutRemarks(inner)]))
}

function readData({ folder, name }) {
  return JSON.parse(readFileSync(join(folder, 'data', `${name}.json`), 'utf8'))
}

function writeData({ folder, name, data }) {
  writeFileSync(join(folder, 'data', `${name}.json`), JSON.stringify(data))
}
