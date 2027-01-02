/** Download chosen Mapillary photos of a place with their view data; run: node scripts/place/fetch-place-photos.mjs --list photos.json --out ../weimar/data/raw/street */
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { loadEnvFile, env } from 'node:process'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const { values } = parseArgs({ options: { list: { type: 'string' }, out: { type: 'string' } } })
if (!values.list || !values.out) throw new Error('--list and --out are needed')
loadEnvFile(fileURLToPath(new URL('../../../.env', import.meta.url)))
if (!env.MAPILLARY_TOKEN) throw new Error('MAPILLARY_TOKEN is missing in .env')
const headers = { Authorization: `OAuth ${env.MAPILLARY_TOKEN}`, 'User-Agent': 'street-photo-fetch/1.0' }
const fields = 'id,captured_at,compass_angle,computed_compass_angle,computed_geometry,geometry,camera_type,camera_parameters,computed_rotation,is_pano,width,height,sequence,creator,thumb_2048_url'

await mkdir(join(values.out, 'photos'), { recursive: true })
const queue = JSON.parse(await readFile(values.list, 'utf8'))
const total = queue.length
const records = []
const failures = []
await Promise.all(Array.from({ length: 12 }, drain))
await writeFile(join(values.out, 'images.json'), JSON.stringify(records))
console.log(`${records.length} of ${total} photos on disk, ${failures.length} failed`, [...new Set(failures)].slice(0, 4).join(' | '))

async function drain() {
  while (queue.length) {
    const { id, x, z } = queue.shift()
    try {
      records.push({ ...await fetchPhoto(id), x, z })
    } catch (error) {
      failures.push(String(error.message).slice(0, 120))
    }
  }
}

async function fetchPhoto(id) {
  const answer = await fetch(`https://graph.mapillary.com/${id}?fields=${fields}`, { headers, signal: AbortSignal.timeout(30_000) })
  if (!answer.ok) throw new Error(`record ${answer.status}`)
  const { thumb_2048_url: address, ...record } = await answer.json()
  const target = join(values.out, 'photos', `${id}.jpg`)
  if (!existsSync(target)) {
    const picture = await fetch(address, { signal: AbortSignal.timeout(60_000) })
    if (!picture.ok) throw new Error(`picture ${picture.status}`)
    await writeFile(target, Buffer.from(await picture.arrayBuffer()))
  }
  return record
}
