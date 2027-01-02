import { Color } from 'three/webgpu'
import type { Point3, Spot } from './spot'

export type ShelterKind = 'tram-shelter' | 'glass-shelter' | 'bus-shelter' | 'arched-shelter' | 'helsinki-shelter'

interface Design { half: [number, number]; frame: Color; roof: Color; rise: number; eaves: number; ends: 'both' | 'one'; /** Sheets of the arched roof that one can look through */ isClear: boolean }

const designs: Record<ShelterKind, Design> = {
  // photo 304783617953452
  'tram-shelter': { half: [2, 0.7], frame: new Color('#23282b'), roof: new Color('#b9c0bd'), rise: 0.42, eaves: 2.3, ends: 'one', isClear: true },
  // photo 736043361756455
  'glass-shelter': { half: [2, 0.8], frame: new Color('#5b4636'), roof: new Color('#aab3b1'), rise: 0.24, eaves: 2.45, ends: 'both', isClear: true },
  // photos 2567070303730619 and 1457837371244452: white, with a thick flat roof reaching far out
  'bus-shelter': { half: [2.1, 0.75], frame: new Color('#d9dcdc'), roof: new Color('#e6e8e7'), rise: 0, eaves: 2.5, ends: 'one', isClear: true },
  // photos 392243625536627 and 1457837371244452: dark steel under a deep arch of ribbed sheets
  'arched-shelter': { half: [2.1, 0.75], frame: new Color('#2a2f32'), roof: new Color('#c3c8c4'), rise: 0.5, eaves: 2.35, ends: 'one', isClear: false },
  // photos 2316655395156123 and 501941611709836: dark green posts, glass on three sides, thin flat roof
  'helsinki-shelter': { half: [2, 0.7], frame: new Color('#21443a'), roof: new Color('#a9b2ae'), rise: 0, eaves: 2.42, ends: 'both', isClear: true },
}
const glass = new Color('#a9c0c2')
const wood = new Color('#7d5836')
const dark = new Color('#2b3032')
const seam = new Color('#b4b9b9')
const blue = new Color('#1b58a4')
const plain = new Color('#eceeed')
const ribs = 6
const arcSteps = 6

/** Glass stop with a bench and a lit panel; the open side faces the road */
export function addShelter({ spot, kind }: { spot: Spot; kind: ShelterKind }) {
  const { half: [w, d], frame, eaves, ends } = designs[kind]
  for (const u of [-w, 0, w]) spot.box({ material: 'metal', min: [u - 0.035, -0.2, -d - 0.035], max: [u + 0.035, eaves, -d + 0.035], colour: frame })
  for (const u of [-w, w]) spot.box({ material: 'metal', min: [u - 0.035, -0.2, d - 0.035], max: [u + 0.035, eaves, d + 0.035], colour: frame })
  for (const y of [0.18, eaves - 0.06]) spot.box({ material: 'metal', min: [-w, y - 0.025, -d - 0.025], max: [w, y + 0.025, -d + 0.025], colour: frame })
  spot.quad({ material: 'clearGlass', corners: [[-w, 0.2, -d], [w, 0.2, -d], [w, eaves - 0.08, -d], [-w, eaves - 0.08, -d]], colour: glass })
  for (const u of ends === 'both' ? [-w, w] : [-w]) addEnd({ spot, u, depth: d, eaves, frame })
  if (ends === 'one') addPanel({ spot, u: w, depth: d, frame })
  spot.box({ material: 'metal', min: [-w * 0.75, 0.43, -d + 0.12], max: [w * 0.45, 0.48, -d + 0.5], colour: wood })
  for (const u of [-w * 0.65, w * 0.35]) spot.box({ material: 'metal', min: [u - 0.03, 0, -d + 0.2], max: [u + 0.03, 0.43, -d + 0.4], colour: dark })
  spot.sign({ name: 'timetable', from: [w * 0.55, 1.2], to: [w * 0.85, 1.75], depth: -d + 0.02 })
  if (kind === 'helsinki-shelter') return addThinRoof({ spot, design: designs[kind] })
  if (kind === 'bus-shelter') return addFlatRoof({ spot, design: designs[kind] })
  addArchedRoof({ spot, design: designs[kind] })
  if (kind === 'arched-shelter') addStopSign({ spot, u: w, depth: -d, from: eaves })
}

function addEnd({ spot, u, depth, eaves, frame }: { spot: Spot; u: number; depth: number; eaves: number; frame: Color }) {
  spot.quad({ material: 'clearGlass', corners: [[u, 0.2, -depth], [u, 0.2, depth], [u, eaves - 0.08, depth], [u, eaves - 0.08, -depth]], colour: glass })
  for (const y of [0.18, eaves - 0.06]) spot.box({ material: 'metal', min: [u - 0.02, y - 0.025, -depth], max: [u + 0.02, y + 0.025, depth], colour: frame })
}

/** Lit poster case that closes one end */
function addPanel({ spot, u, depth, frame }: { spot: Spot; u: number; depth: number; frame: Color }) {
  spot.box({ material: 'metal', min: [u - 0.09, 0.15, -depth + 0.05], max: [u + 0.09, 2.15, depth - 0.05], colour: frame })
  spot.poster({ design: Math.abs(Math.round(spot.origin.x)), u: [u - 0.095, u + 0.095], y: [0.35, 2.05], w: [-depth + 0.13, depth - 0.13] })
}

function addFlatRoof({ spot, design: { half: [w, d], eaves, roof, frame } }: { spot: Spot; design: Design }) {
  spot.box({ material: 'metal', min: [-w - 0.3, eaves, -d - 0.25], max: [w + 0.3, eaves + 0.2, d + 0.7], colour: roof })
  spot.box({ material: 'metal', min: [-w - 0.27, eaves - 0.03, -d - 0.22], max: [w + 0.27, eaves, d + 0.67], colour: seam })
  // white pylon at one end and the small name box above it
  spot.box({ material: 'metal', min: [-w - 0.12, -0.2, -d], max: [-w + 0.06, eaves, -d + 0.5], colour: roof })
  spot.box({ material: 'metal', min: [-w - 0.1, eaves + 0.2, -d + 0.05], max: [-w + 0.04, eaves + 1, -d + 0.55], colour: roof })
  spot.box({ material: 'metal', min: [-w - 0.105, eaves + 0.72, -d + 0.045], max: [-w + 0.045, eaves + 0.94, -d + 0.555], colour: frame })
}

/** Thin roof with a green edge, a dotted band on the glass at the height of a hand and a case with the map */
function addThinRoof({ spot, design: { half: [w, d], eaves, roof, frame } }: { spot: Spot; design: Design }) {
  spot.box({ material: 'metal', min: [-w - 0.18, eaves, -d - 0.14], max: [w + 0.18, eaves + 0.11, d + 0.3], colour: frame })
  spot.box({ material: 'metal', min: [-w - 0.14, eaves + 0.11, -d - 0.1], max: [w + 0.14, eaves + 0.125, d + 0.26], colour: roof })
  for (let u = -w + 0.1; u < w; u += 0.12) spot.box({ material: 'metal', min: [u, 1.04, -d - 0.006], max: [u + 0.06, 1.1, -d + 0.006], colour: plain })
  for (const u of [-w, w]) for (let z = -d + 0.1; z < d - 0.06; z += 0.12) spot.box({ material: 'metal', min: [u - 0.006, 1.04, z], max: [u + 0.006, 1.1, z + 0.06], colour: plain })
  spot.box({ material: 'metal', min: [w * 0.5, 0.95, -d + 0.02], max: [w * 0.9, 1.95, -d + 0.08], colour: frame })
  spot.sign({ name: 'timetable', from: [w * 0.53, 1], to: [w * 0.87, 1.9], depth: -d + 0.09 })
}

/** Blue sign of a bus stop with a white field and a small bus, seen from both sides along the road */
function addStopSign({ spot, u, depth, from }: { spot: Spot; u: number; depth: number; from: number }) {
  spot.box({ material: 'metal', min: [u - 0.035, from, depth - 0.035], max: [u + 0.035, from + 0.95, depth + 0.035], colour: dark })
  const low = from + 0.6
  spot.box({ material: 'metal', min: [u - 0.05, low, depth - 0.35], max: [u + 0.05, low + 1.05, depth + 0.35], colour: blue })
  spot.box({ material: 'metal', min: [u - 0.054, low + 0.32, depth - 0.25], max: [u + 0.054, low + 0.92, depth + 0.25], colour: plain })
  spot.box({ material: 'metal', min: [u - 0.058, low + 0.47, depth - 0.19], max: [u + 0.058, low + 0.76, depth + 0.19], colour: dark })
  spot.box({ material: 'metal', min: [u - 0.061, low + 0.61, depth - 0.16], max: [u + 0.061, low + 0.71, depth + 0.16], colour: plain })
  for (const side of [-0.11, 0.11]) spot.box({ material: 'metal', min: [u - 0.058, low + 0.42, depth + side - 0.035], max: [u + 0.058, low + 0.48, depth + side + 0.035], colour: dark })
}

function addArchedRoof({ spot, design: { half: [w, d], eaves, rise, roof, frame, isClear } }: { spot: Spot; design: Design }) {
  const from = -d - 0.12
  const span = d * 2 + 0.55
  const arc = Array.from({ length: arcSteps + 1 }, (_, i): [number, number] => [eaves + Math.sin((i / arcSteps) * Math.PI * 0.86) * rise, from + (span * i) / arcSteps])
  const wide = w + 0.2
  for (let i = 1; i < arc.length; i++) {
    const [[y0, w0], [y1, w1]] = [arc[i - 1], arc[i]]
    const sheet: [Point3, Point3, Point3, Point3] = [[-wide, y0 + 0.03, w0], [-wide, y1 + 0.03, w1], [wide, y1 + 0.03, w1], [wide, y0 + 0.03, w0]]
    if (isClear) spot.quad({ material: 'clearGlass', corners: sheet, colour: roof })
    else for (const corners of [sheet, [sheet[3], sheet[2], sheet[1], sheet[0]] satisfies typeof sheet]) spot.quad({ material: 'metal', corners, colour: roof })
  }
  for (let i = 0; i <= ribs; i++) {
    const u = -wide + (wide * 2 * i) / ribs
    spot.tube({ material: 'metal', path: arc.map(([y, z]) => [u, y, z]), radii: arc.map(() => 0.03), sides: 4, colour: frame })
  }
  for (const [y, z] of [arc[0], arc[arcSteps]]) spot.box({ material: 'metal', min: [-wide, y - 0.04, z - 0.03], max: [wide, y + 0.04, z + 0.03], colour: frame })
}
