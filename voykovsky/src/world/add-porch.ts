import { Color, Vector3 } from 'three/webgpu'
import type { Porch } from './area'
import type { FacadeJob } from './facade-job'
import { groundAt } from './ground-at'

const tile = new Color('#cdc9b2')
const tread = new Color('#a7aaa9')
const white = new Color('#dcdcd4')
const leaf = new Color('#5b3a2c')
const [post, step] = [0.12, 0.16]

/** Raised tiled landing with steps at one side, a deep canopy on steel posts and grilles with rings between them */
export function addPorch({ job, porch: { at, width, depth, height, colour } }: { job: FacadeJob; porch: Porch }) {
  const { face, layers: { metal, stone, largeTile: tiles } } = job
  const paint = new Color(colour)
  const u0 = Math.min(Math.max(face.length * at - width / 2, 0), face.length - width)
  const u1 = u0 + width
  const ground = groundAt(job, (u0 + u1) / 2)
  const floor = ground + 5 * step
  const top = ground + height
  // the steps climb along the wall, the landing keeps the rest
  const landing = u0 + 1.1
  job.traces.addShelter([[landing - 0.35, 0], [u1 + 0.25, 0], [u1 + 0.25, depth + 0.3], [landing - 0.35, depth + 0.3]].map(([u, d]) => face.point(u, top - 0.1, d)))
  face.box({ builder: tiles, min: [landing, ground - 0.5, 0], max: [u1, floor, depth], colour: tile })
  for (let i = 0; i < 5; i++) face.box({ builder: stone, min: [landing - (4 - i) * 0.3, ground - 0.5, 0], max: [landing, ground + (i + 1) * step, depth], colour: tread })
  // tiled parapet in front of the landing and at its closed end
  face.box({ builder: tiles, min: [landing, floor, depth - 0.2], max: [u1, floor + 0.75, depth], colour: tile, hasBack: true })
  face.box({ builder: tiles, min: [u1 - 0.2, floor, 0], max: [u1, floor + 0.75, depth - 0.2], colour: tile, hasBack: true })
  for (const u of [landing + 0.02, (landing + u1) / 2, u1 - post - 0.02]) face.box({ builder: metal, min: [u, floor, depth - post - 0.04], max: [u + post, top, depth - 0.04], colour: paint, hasBack: true })
  face.box({ builder: metal, min: [landing - 0.35, top - 0.1, 0], max: [u1 + 0.25, top + 0.42, depth + 0.3], colour: paint, hasBack: true })
  for (const y of [floor + 0.8, top - 0.25]) face.box({ builder: metal, min: [landing, y, depth - 0.12], max: [u1, y + 0.05, depth - 0.06], colour: paint, hasBack: true })
  addGrille({ job, from: landing + post, to: u1 - post, low: floor + 0.85, high: top - 0.25, d: depth - 0.09 })
  const middle = (landing + u1) / 2
  face.box({ builder: metal, min: [middle - 0.55, floor, 0], max: [middle + 0.55, floor + 2.1, 0.09], colour: paint })
  face.box({ builder: metal, min: [middle - 0.47, floor + 0.04, 0.09], max: [middle + 0.47, floor + 2.02, 0.12], colour: leaf })
}

/** Thin white bars with a row of rings in the middle */
function addGrille({ job: { face, layers: { metal } }, from, to, low, high, d }: { job: FacadeJob; from: number; to: number; low: number; high: number; d: number }) {
  const count = Math.max(Math.round((to - from) / 0.2), 2)
  const middle = low + (high - low) * 0.55
  for (let i = 0; i <= count; i++) {
    const u = from + ((to - from) * i) / count
    metal.tube({ path: [face.point(u, low, d), face.point(u, high, d)], radii: [0.012, 0.012], sides: 4, colour: white })
    if (i % 2 || i === count) continue
    const centre = u + (to - from) / count
    const ring = Array.from({ length: 11 }, (_, k): Vector3 => face.point(centre + Math.cos((k / 10) * Math.PI * 2) * 0.1, middle + Math.sin((k / 10) * Math.PI * 2) * 0.1, d))
    metal.tube({ path: ring, radii: ring.map(() => 0.012), sides: 4, colour: white })
  }
}
