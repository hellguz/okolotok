import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { hidePlace } from './hide-addresses.mjs'

const needed = ['name', 'title', 'centre', 'half', 'time', 'start', 'views', 'traffic']
/** What a place gets that says nothing about it */
const usual = { language: 'en', climate: 'moscow', ground: { streetTurn: 0, avenueTurn: 0 } }

/** Folder, place.json and own pieces of the place that the environment variable place names: voykovsky, which is the app itself, or a folder beside or in it */
export function readPlace(root) {
  const name = process.env.place || 'voykovsky'
  const isHome = name === 'voykovsky'
  const folder = isHome ? root : [resolve(root, name), resolve(root, '..', name)].find((path) => existsSync(join(path, 'place.json')))
  if (!folder) throw new Error(`There is no folder with a place.json for ${name}`)
  const read = JSON.parse(readFileSync(join(folder, 'place.json'), 'utf8'))
  const missing = needed.filter((key) => read[key] === undefined)
  if (missing.length > 0) throw new Error(`place.json of ${name} lacks ${missing.join(', ')}`)
  const parts = [join(folder, isHome ? 'place/index.ts' : 'src/index.ts'), join(root, 'src/place/no-parts.ts')].find((path) => existsSync(path))
  const data = { storage: `${read.name} `, ...usual, ...read }
  const hidesAddresses = read.hidesAddresses === true
  return { isHome, folder, parts, hidesAddresses, data: hidesAddresses ? hidePlace(data) : data }
}
