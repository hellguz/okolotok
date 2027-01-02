/** Asks Mapillary for author and date of the photos on disk that have no record, no pictures; run: node scripts/fetch-photo-authors.mjs [voykovsky folder] [more ids, separated by commas] */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { loadEnvFile } from 'node:process'
import { setTimeout as wait } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const perRequest = 50
const tries = 5
const project = resolve(process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url)))
const street = join(project, 'data/raw/street')
const target = join(street, 'older-photos.json')

loadEnvFile(join(project, '../.env'))
const token = process.env.MAPILLARY_TOKEN
if (!token) throw new Error('MAPILLARY_TOKEN is missing in .env')

const recorded = new Set(['street-level', 'sign-photos'].flatMap(name => readJson(join(project, `data/sources/${name}.json`)).photos.map(photo => String(photo.id))))
const onDisk = ['mapillary', 'older'].flatMap(name => readdirSync(join(street, name))).filter(file => file.endsWith('.jpg')).map(file => file.slice(0, -4))
const more = (process.argv[3] ?? '').split(',').filter(Boolean)
const known = new Map(existsSync(target) ? readJson(target).photos.map(photo => [photo.id, photo]) : [])
const wanted = [...new Set([...onDisk, ...more])].filter(id => !recorded.has(id) && !known.has(id))
const gone = []

for (let i = 0; i < wanted.length; i += perRequest) {
  await ask(wanted.slice(i, i + perRequest))
  await wait(300)
}

const photos = [...known.values()].sort((a, b) => a.id.localeCompare(b.id))
writeFileSync(target, JSON.stringify({
  about: 'Downloaded Mapillary photos that street-level.json and sign-photos.json do not list. Page of each: https://www.mapillary.com/app/?pKey=<id>',
  checked: new Date().toISOString().slice(0, 10),
  licence: 'CC BY-SA 4.0',
  licenceNote: 'The Mapillary terms say CC BY-SA without a version; 4.0 is not confirmed',
  licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  unavailable: gone,
  photos
}).replaceAll('{"id"', '\n{"id"'))
console.log(`${wanted.length} asked, ${photos.length} recorded, ${photos.filter(photo => !photo.author).length} without author, ${gone.length} unavailable`)

/** One lost id can fail a whole request, so a refused group is halved until the lost one is alone */
async function ask(ids) {
  const answer = await request(ids)
  if (!answer) {
    if (ids.length === 1) return void gone.push(ids[0])
    const half = Math.ceil(ids.length / 2)
    await ask(ids.slice(0, half))
    return ask(ids.slice(half))
  }
  const missing = []
  for (const id of ids) {
    const about = answer[id]
    if (about) known.set(id, { id, author: about.creator?.username ?? null, date: about.captured_at ? new Date(about.captured_at).toISOString().slice(0, 10) : null })
    else missing.push(id)
  }
  if (missing.length && ids.length > 1) for (const id of missing) await ask([id])
  else gone.push(...missing)
}

async function request(ids) {
  let last = ''
  for (let attempt = 0; attempt < tries; attempt++) {
    if (attempt) await wait(2000 * 2 ** attempt)
    const response = await fetch(`https://graph.mapillary.com/?ids=${ids.join(',')}&fields=id,creator,captured_at`, {
      headers: { Authorization: `OAuth ${token}`, 'User-Agent': 'street-photo-fetch/1.0' }, signal: AbortSignal.timeout(60_000)
    }).catch(error => ({ status: error.name }))
    if (response.ok) return response.json()
    const error = response.json ? (await response.json().catch(() => ({}))).error : undefined
    last = `${response.status} code ${error?.code} ${String(error?.message).slice(0, 90)}`
    if (error?.code === 100) return undefined
    if (response.status === 401 || error?.code === 190) break
  }
  throw new Error(`Mapillary refused: ${last}`)
}

function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'))
}
