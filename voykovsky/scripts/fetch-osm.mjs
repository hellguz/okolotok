/** Download the OpenStreetMap data of the area and its surroundings; run: node scripts/fetch-osm.mjs [--out file] [--bbox S,W,N,E] */
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { values } = parseArgs({
  options: {
    out: { type: 'string', default: resolve(import.meta.dirname, '../data/raw/osm-pad.json') },
    bbox: { type: 'string', default: '55.81398,37.49576,55.82095,37.50950' },
  },
})

const query = `[out:json][timeout:120][bbox:${values.bbox}];(node;way;relation;);out geom;`
const response = await fetch('https://overpass-api.de/api/interpreter', {
  method: 'POST',
  headers: { 'User-Agent': 'osm-fetch-script/1.0' },
  body: new URLSearchParams({ data: query }),
})
if (!response.ok) throw new Error(`Overpass answered ${response.status}, it is often busy: try again in a minute`)
const data = await response.json()
// a query that runs out of time still answers 200, with a remark and part of the data
if (data.remark || !data.elements.length) throw new Error(`Overpass sent incomplete data: ${data.remark ?? 'no elements'}`)

await mkdir(dirname(values.out), { recursive: true })
await writeFile(values.out, JSON.stringify(data))
console.log(`${data.elements.length} elements of ${data.osm3s.timestamp_osm_base} saved to ${values.out}`)
