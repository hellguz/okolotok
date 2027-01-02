import { Color, Vector3 } from 'three/webgpu'
import type { MeshBuilder } from '../../geometry/mesh-builder'
import type { Area } from '../area'
import { groundHeight } from '../ground-height'
import { Spot } from '../street/spot'
import type { StreetParts } from '../street/street-parts'
import type { RailwayFootbridge } from './railway'

const asphalt = new Color('#73716e')
const steel = new Color('#bcc0bd')
const dark = new Color('#8d918f')
const concrete = new Color('#c4c1b8')
const white = new Color('#dcddd8')
const rust = new Color('#96643f')
const girder = 0.95
const plate = 0.14

/** Bridge for walkers over the tracks: a deck between two pale girders on pairs of concrete columns and sheets over the wires. Steps and railings come from the street kit */
export function addFootbridge({ area, parts, bridge: { deck, flights, columns, screens } }: { area: Area; parts: StreetParts; bridge: RailwayFootbridge }) {
  addDeck({ parts, sections: deck, depth: girder, hasEnds: true })
  for (const { isLanding, sections } of flights) if (isLanding) addDeck({ parts, sections, depth: 0.24, hasEnds: true })
  for (const column of columns) addColumns({ area, parts, column })
  const top = deck[0][4]
  for (const [x, z, angle, length] of screens) addScreen({ spot: new Spot({ parts, origin: new Vector3(x, top, z), angle }), half: length / 2 })
}

function addDeck({ parts, sections, depth, hasEnds }: { parts: StreetParts; sections: number[][]; depth: number; hasEnds: boolean }) {
  const [x, z] = sections[0]
  const metal = parts.at({ material: 'metal', x, z })
  for (let i = 1; i < sections.length; i++) {
    const [[a, b], [c, d]] = [cornersOf(sections[i - 1]), cornersOf(sections[i])]
    if (a.distanceTo(c) + b.distanceTo(d) < 0.02) continue
    const length = a.distanceTo(c)
    parts.at({ material: 'deck', x, z }).quad(a, c, d, b, [0, 0, length, a.distanceTo(b)], asphalt)
    metal.quad(lowered(b, plate), lowered(d, plate), lowered(c, plate), lowered(a, plate), [0, 0, length, a.distanceTo(b)], dark)
    addGirder({ metal, from: a, to: c, depth })
    addGirder({ metal, from: d, to: b, depth })
  }
  if (!hasEnds) return
  const [first, last] = [cornersOf(sections[0]), cornersOf(sections[sections.length - 1])]
  for (const [p, q] of [[first[1], first[0]], [last[0], last[1]]]) metal.quad(lowered(p, plate + 0.06), lowered(q, plate + 0.06), q, p, [0, 0, p.distanceTo(q), plate], steel)
}

/** Steel beam with flanges and stiffeners; its outer side is to the right of the way from one end to the other */
function addGirder({ metal, from, to, depth }: { metal: MeshBuilder; from: Vector3; to: Vector3; depth: number }) {
  const along = new Vector3().subVectors(to, from)
  const length = along.length()
  if (length < 0.02) return
  along.normalize()
  const out = along.clone().cross(new Vector3(0, 1, 0))
  metal.box({ origin: from, right: along, out, min: [0, -depth, -0.02], max: [length, 0.03, 0], colour: steel })
  metal.box({ origin: from, right: along, out, min: [0, -depth - 0.025, -0.1], max: [length, -depth, 0.08], colour: steel })
  metal.box({ origin: from, right: along, out, min: [0, 0.005, -0.06], max: [length, 0.035, 0.07], colour: steel })
  if (depth < 0.5) return
  for (let u = 1; u < length; u += 1.5) metal.box({ origin: from, right: along, out, min: [u - 0.008, -depth, 0], max: [u + 0.008, 0.005, 0.07], colour: steel })
}

function addColumns({ area, parts, column: [x, z, angle, top, half] }: { area: Area; parts: StreetParts; column: number[] }) {
  const base = groundHeight({ area, x, z })
  const spot = new Spot({ parts, origin: new Vector3(x, base, z), angle })
  const height = top - base
  const w = half - 0.5
  for (const side of [-w, w]) {
    spot.box({ material: 'plaster', min: [-0.21, -0.3, side - 0.21], max: [0.21, height - 0.75, side + 0.21], colour: concrete })
    // the cap widens in steps under the girder
    for (const [k, wide] of [0.27, 0.35, 0.43].entries()) spot.box({ material: 'plaster', min: [-wide, height - 0.75 + k * 0.14, side - wide], max: [wide, height - 0.61 + k * 0.14, side + wide], colour: concrete })
  }
  spot.box({ material: 'plaster', min: [-0.3, height - 0.33, -half + 0.05], max: [0.3, height, half - 0.05], colour: concrete })
  if (height < 4) return
  spot.box({ material: 'plaster', min: [-0.16, 0.75, -w], max: [0.16, 1.2, w], colour: concrete })
}

/** Sheet metal up to the handrail with a framed clear panel above it */
function addScreen({ spot, half }: { spot: Spot; half: number }) {
  spot.box({ material: 'metal', min: [-half, 0.08, -0.06], max: [half, 1.3, -0.045], colour: white })
  for (const y of [0.08, 1.24]) spot.box({ material: 'metal', min: [-half, y, -0.075], max: [half, y + 0.07, 0.07], colour: rust })
  for (let u = -half + 0.2; u < half; u += 0.2) spot.box({ material: 'metal', min: [u - 0.012, 0.15, 0.045], max: [u + 0.012, 1.24, 0.06], colour: white })
  for (const u of [-half, half]) spot.box({ material: 'metal', min: [u - 0.03, 0, -0.03], max: [u + 0.03, 2.25, 0.03], colour: white })
  spot.quad({ material: 'clearGlass', corners: [[-half, 1.3, 0], [half, 1.3, 0], [half, 2.2, 0], [-half, 2.2, 0]], colour: white })
  spot.box({ material: 'metal', min: [-half, 2.2, -0.025], max: [half, 2.25, 0.025], colour: white })
}

function cornersOf([ax, az, bx, bz, height]: number[]) {
  return [new Vector3(ax, height, az), new Vector3(bx, height, bz)]
}

function lowered(point: Vector3, by: number) {
  return point.clone().setY(point.y - by)
}
