import { Color, Vector3 } from 'three/webgpu'
import type { Area } from '../area'
import { groundHeight } from '../ground-height'
import { Spot, type Point3 } from '../street/spot'
import type { StreetParts } from '../street/street-parts'
import type { Railway, RailwayPortal } from './railway'

const plinth = new Color('#8d887f')
const steel = new Color('#8f9698')
const glaze = new Color('#6d3a26')
const cap = new Color('#8b9092')
const sign = new Color('#e9e9e4')
/** Post: half its depth along the track, half the width of its channels and the metres between two rungs */
const ladder = { half: 0.29, wing: 0.11, rung: 0.62 }
/** Lattice beam: half its depth along the track and the heights of its chords above the wire that hangs from it */
const beam = { half: 0.24, low: 0.75, high: 1.42, bay: 1.1 }

/** Two galvanised ladder posts with a steel lattice beam over the tracks; every wire hangs from it by insulators and is pulled aside by an arm */
export function addPortal({ area, railway, parts, portal: { feet: [first, last], spots } }: { area: Area; railway: Railway; parts: StreetParts; portal: RailwayPortal }) {
  const [x, z] = first
  const base = groundHeight({ area, x, z })
  const spot = new Spot({ parts, origin: new Vector3(x, base, z), angle: Math.atan2(z - last[1], last[0] - x) })
  const length = Math.hypot(last[0] - x, last[1] - z)
  const contact = railway.railTop + railway.contactHeight
  const carrier = contact + railway.systemHeight
  const [low, high] = [carrier + beam.low, carrier + beam.high]
  for (const u of [0, length]) addPost({ spot, u, top: high + 0.15 })
  addLattice({ spot, length, low, high })
  spots.forEach(([sx, sz], i) => {
    const u = Math.hypot(sx - x, sz - z)
    addHanger({ spot, u, carrier, low, contact, hand: i % 2 ? 1 : -1 })
  })
}

/** Ladder of two channels with rungs and plates; it reaches past the beam to carry the feeders on a cross-arm */
function addPost({ spot, u, top }: { spot: Spot; u: number; top: number }) {
  const { half, wing, rung } = ladder
  spot.box({ material: 'plaster', min: [u - 0.42, -0.4, -0.55], max: [u + 0.42, 0.22, 0.55], colour: plinth })
  for (const side of [-1, 1]) {
    const [near, far] = [side * half, side * (half - 0.05)].sort((a, b) => a - b)
    spot.box({ material: 'metal', min: [u - wing, 0.1, near], max: [u + wing, top + 1.5, far], colour: steel })
    for (const edge of [-wing, wing - 0.012]) spot.box({ material: 'metal', min: [u + edge, 0.1, side > 0 ? half - 0.11 : -half], max: [u + edge + 0.012, top + 1.5, side > 0 ? half : -half + 0.11], colour: steel })
  }
  for (let y = 0.7; y < top + 1.4; y += rung) for (const edge of [-wing, wing - 0.012]) spot.box({ material: 'metal', min: [u + edge, y, -half], max: [u + edge + 0.012, y + 0.1, half], colour: steel })
  // the number of the post faces the train
  for (const w of [half + 0.005, -half - 0.017]) spot.box({ material: 'metal', min: [u - 0.11, 2.6, w], max: [u + 0.11, 2.95, w + 0.012], colour: sign })
  spot.box({ material: 'metal', min: [u - 0.95, top + 1.15, -0.05], max: [u + 0.95, top + 1.24, 0.05], colour: steel })
  for (const aside of [-0.85, 0.85]) spot.turned({ material: 'metal', at: [u + aside, 0], profile: [[top + 1.24, 0.03], [top + 1.28, 0.075], [top + 1.36, 0.07], [top + 1.38, 0.045], [top + 1.42, 0.06], [top + 1.48, 0]], sides: 8, colour: glaze })
}

function addLattice({ spot, length, low, high }: { spot: Spot; length: number; low: number; high: number }) {
  const { half } = beam
  for (const y of [low, high]) for (const w of [-half, half]) spot.box({ material: 'metal', min: [-0.35, y - 0.04, w - 0.04], max: [length + 0.35, y + 0.04, w + 0.04], colour: steel })
  const count = Math.max(Math.round(length / beam.bay), 2)
  for (let i = 0; i < count; i++) {
    const [a, b] = [(i * length) / count, ((i + 1) * length) / count]
    const [from, to] = i % 2 ? [high, low] : [low, high]
    for (const w of [-half, half]) {
      addBar({ spot, path: [[a, from, w], [b, to, w]] })
      addBar({ spot, path: [[b, low, w], [b, high, w]] })
    }
    for (const y of [low, high]) addBar({ spot, path: [[a, y, i % 2 ? half : -half], [b, y, i % 2 ? -half : half]] })
  }
}

/** Insulators down to the carrying wire, and a strut beside the track whose arm holds the contact wire */
function addHanger({ spot, u, carrier, low, contact, hand }: { spot: Spot; u: number; carrier: number; low: number; contact: number; hand: number }) {
  spot.box({ material: 'metal', min: [u - 0.05, low - 0.06, -beam.half], max: [u + 0.05, low, beam.half], colour: steel })
  addInsulator({ spot, u, from: low - 0.06, to: carrier + 0.03 })
  const strut = u + hand * 1.75
  addBar({ spot, path: [[strut, low, 0], [strut, contact + 0.28, 0]], radius: 0.035 })
  addBar({ spot, path: [[strut, contact + 0.95, 0], [strut, low, beam.half]], radius: 0.02 })
  const inner = strut - hand * 0.5
  spot.tube({ material: 'metal', path: Array.from({ length: 9 }, (_, i): Point3 => [strut - (hand * 0.5 * i) / 8, contact + 0.4, 0]), radii: Array.from({ length: 9 }, (_, i) => (i % 2 ? 0.065 : 0.025)), sides: 8, colour: glaze })
  addBar({ spot, path: [[inner, contact + 0.4, 0], [u - hand * 0.3, contact + 0.3, 0], [u - hand * 0.3, contact + 0.02, 0]], radius: 0.016 })
}

/** String of glazed discs */
function addInsulator({ spot, u, from, to }: { spot: Spot; u: number; from: number; to: number }) {
  addBar({ spot, path: [[u, from, 0], [u, to, 0]], radius: 0.012 })
  const count = 3
  for (let i = 0; i < count; i++) {
    const y = to + 0.1 + ((from - to - 0.2) * (i + 0.5)) / count
    spot.turned({ material: 'metal', at: [u, 0], profile: [[y - 0.035, 0.03], [y - 0.025, 0.125], [y, 0.12], [y + 0.03, 0.045]], sides: 10, colour: glaze })
    spot.turned({ material: 'metal', at: [u, 0], profile: [[y + 0.03, 0.045], [y + 0.09, 0.04], [y + 0.095, 0]], sides: 8, colour: cap })
  }
}

function addBar({ spot, path, radius = 0.022 }: { spot: Spot; path: Point3[]; radius?: number }) {
  spot.tube({ material: 'metal', path, radii: path.map(() => radius), sides: 4, colour: steel })
}
