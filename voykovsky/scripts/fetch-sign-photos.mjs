/** Fetch single open Mapillary photos in full size for the solved comparison cameras into data/photos/ and describe them in data/sources/sign-photos.json.
 * Run: node scripts/fetch-sign-photos.mjs <id> [<id> ...]. Photos that are there already are kept. */
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { loadEnvFile } from 'node:process'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const root = fileURLToPath(new URL('..', import.meta.url))
const list = join(root, 'data/sources/sign-photos.json')
const fields = 'id,captured_at,compass_angle,computed_compass_angle,computed_geometry,geometry,camera_type,camera_parameters,computed_rotation,width,height,creator,thumb_original_url,thumb_2048_url'
const { positionals: ids } = parseArgs({ allowPositionals: true })

loadEnvFile(findSettings(root))
const token = process.env.MAPILLARY_TOKEN
if (!token) throw new Error('MAPILLARY_TOKEN is missing in .env')
await mkdir(join(root, 'data/photos'), { recursive: true })
const saved = existsSync(list) ? JSON.parse(await readFile(list, 'utf8')) : { about: 'Photos behind the solved cameras of shops and adverts, written by scripts/fetch-sign-photos.mjs. For looking only, never as textures.', photos: [] }
for (const id of ids) {
  const file = join(root, 'data/photos', `${id}.jpg`)
  if (existsSync(file) && saved.photos.some((photo) => photo.id === id && photo.hour !== undefined)) continue
  const response = await fetch(`https://graph.mapillary.com/${id}?fields=${fields}`, { headers: { Authorization: `OAuth ${token}` } })
  if (!response.ok) throw new Error(`Mapillary answered ${response.status} for photo ${id}`)
  const about = await response.json()
  saved.photos = [...saved.photos.filter((photo) => photo.id !== id), describe(about)]
  if (existsSync(file)) continue
  const picture = await fetch(about.camera_type === 'perspective' ? about.thumb_2048_url : about.thumb_original_url)
  if (!picture.ok) throw new Error(`The picture of ${id} answered ${picture.status}`)
  await writeFile(file, Buffer.from(await picture.arrayBuffer()))
}
await writeFile(list, JSON.stringify(saved, null, 2))

function describe(about) {
  const [lon, lat] = (about.computed_geometry ?? about.geometry).coordinates
  return {
    source: 'mapillary', id: about.id, lon, lat, heading: about.computed_compass_angle ?? about.compass_angle, width: about.width, height: about.height,
    date: new Date(about.captured_at).toISOString().slice(0, 10), hour: moscowHour(about.captured_at), author: about.creator.username, licence: 'CC BY-SA 4.0', licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/', page: `https://www.mapillary.com/app/?pKey=${about.id}`,
    camera: { type: about.camera_type, parameters: about.camera_parameters, rotation: about.computed_rotation },
  }
}

/** The .env lies in a folder above, at another depth in a working copy */
function findSettings(folder) {
  const file = join(folder, '.env')
  if (existsSync(file)) return file
  if (dirname(folder) === folder) throw new Error('No .env found in the folders above')
  return findSettings(dirname(folder))
}

/** Hour of the day in Moscow (UTC+3) with two decimals, as the clock of the camera had it */
function moscowHour(milliseconds) {
  return Math.round(((milliseconds / 3600000 + 3) % 24) * 100) / 100
}
