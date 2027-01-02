import { Color, Vector3 } from 'three/webgpu'
import type { Point2 } from '../area'
import { Spot, type Point3 } from '../street/spot'
import type { StreetParts } from '../street/street-parts'

const lining = new Color('#b9b09a')
const beam = new Color('#6e665b')
const paint = new Color('#7f8c96')
const fascia = new Color('#40362e')
const sheet = new Color('#5d5751')
const light = new Color('#f3f6fa')
/** Metres between two posts, each with its cross-beam */
const bay = 6
const postRadius = 0.21
/** Cross-section in metres aside and above the floor: beams reach the inner edge, from which the metal sides lean outwards */
const roof = { inner: 2.92, half: 3.47, beam: 3.28, low: 3.6, ceiling: 3.8, high: 4.22 }
/** Distance and depth of the ribs under the ceiling slabs */
const rib = { pitch: 0.95, high: 0.13, half: 0.05 }

/** Long roof of concrete slabs on one row of posts with cross-beams, dark ribbed metal around it and light strips (Commons 194365861, 201594813) */
export function addCanopy({ parts, x, z, angle, length, floor }: { parts: StreetParts; x: number; z: number; angle: number; length: number; floor: number }) {
  const spot = new Spot({ parts, origin: new Vector3(x, floor, z), angle })
  const count = Math.max(Math.round(length / bay), 1)
  const pitch = length / count
  const half = length / 2
  for (let i = 0; i < count; i++) {
    addPost({ spot, u: (i + 0.5) * pitch - half })
    for (const side of [-1, 1]) addLight({ spot, from: (i + 1) * pitch - half - 0.7, to: (i + 1) * pitch - half + 0.7, w: side * 1.45 })
  }
  addCeiling({ spot, half })
  for (const side of [-1, 1]) {
    addSide({ spot, half, side })
    addEnd({ spot, half, side })
  }
}

function addPost({ spot, u }: { spot: Spot; u: number }) {
  spot.turned({ material: 'plaster', at: [u, 0], profile: [[0, postRadius], [roof.beam, postRadius], [roof.beam + 0.005, 0]], sides: 14, colour: paint })
  // the beam is deepest over its post
  const outline: Point2[] = [[-roof.inner, roof.beam + 0.16], [-0.6, roof.beam], [0.6, roof.beam], [roof.inner, roof.beam + 0.16], [roof.inner, roof.ceiling], [-roof.inner, roof.ceiling]]
  const [front, back] = [u + 0.2, u - 0.2].map((at) => outline.map(([w, y]): Point3 => [at, y, -w]))
  for (const [ring, isBack] of [[front, false], [back, true]] as const) {
    const [a, b, c, d, e, f] = ring
    for (const corners of [[a, b, e, f], [b, c, d, e]]) {
      const [p, q, r, s] = corners
      spot.quad({ material: 'plaster', corners: isBack ? [q, p, s, r] : [p, q, r, s], colour: beam })
    }
  }
  for (let i = 1; i < 4; i++) spot.quad({ material: 'plaster', corners: [back[i - 1], back[i], front[i], front[i - 1]], colour: beam })
}

function addCeiling({ spot, half }: { spot: Spot; half: number }) {
  const { inner, half: wide, ceiling, high } = roof
  spot.quad({ material: 'plaster', corners: [[-half, ceiling, -inner], [half, ceiling, -inner], [half, ceiling, inner], [-half, ceiling, inner]], colour: lining })
  for (let w = rib.pitch / 2; w < inner; w += rib.pitch) for (const side of [-1, 1]) spot.box({ material: 'plaster', min: [-half, ceiling - rib.high, side * w - rib.half], max: [half, ceiling, side * w + rib.half], colour: lining })
  spot.quad({ material: 'roofMetal', corners: [[-half, high, wide], [half, high, wide], [half, high, -wide], [-half, high, -wide]], colour: sheet })
}

/** Metal along one side, seen from the track and from below, where its ribs show */
function addSide({ spot, half, side }: { spot: Spot; half: number; side: number }) {
  const { inner, half: wide, low, ceiling, high } = roof
  const [a, b] = [-side * half, side * half]
  const [near, far] = [side * inner, side * wide]
  spot.quad({ material: 'metal', corners: [[a, low, near], [b, low, near], [b, high - 0.12, far], [a, high - 0.12, far]], colour: fascia })
  spot.quad({ material: 'metal', corners: [[a, high - 0.12, far], [b, high - 0.12, far], [b, high + 0.04, far], [a, high + 0.04, far]], colour: fascia })
  spot.quad({ material: 'metal', corners: [[b, low, near], [a, low, near], [a, ceiling, near], [b, ceiling, near]], colour: fascia })
  for (let u = -half + 0.5; u < half; u += 1) spot.tube({ material: 'metal', path: [[u, low, near], [u, high - 0.12, far]], radii: [0.025, 0.025], sides: 4, colour: fascia })
}

/** Plate with sloping corners and upright ribs across one end */
function addEnd({ spot, half, side }: { spot: Spot; half: number; side: number }) {
  const { inner, half: wide, low, high } = roof
  const u = side * half
  const place = (w: number, y: number): Point3 => [u, y, -side * w]
  spot.quad({ material: 'metal', corners: [place(-inner, low), place(inner, low), place(wide, high - 0.12), place(-wide, high - 0.12)], colour: fascia })
  spot.quad({ material: 'metal', corners: [place(-wide, high - 0.12), place(wide, high - 0.12), place(wide, high + 0.04), place(-wide, high + 0.04)], colour: fascia })
  for (let w = -inner; w <= inner + 0.01; w += inner / 4) spot.tube({ material: 'metal', path: [place(w, low), place(w, high)], radii: [0.03, 0.03], sides: 4, colour: fascia })
}

function addLight({ spot, from, to, w }: { spot: Spot; from: number; to: number; w: number }) {
  const y = roof.ceiling - rib.high - 0.07
  spot.box({ material: 'metal', min: [from - 0.05, y, w - 0.07], max: [to + 0.05, y + 0.06, w + 0.07], colour: lining })
  spot.quad({ material: 'glow', corners: [[from, y - 0.004, w - 0.05], [to, y - 0.004, w - 0.05], [to, y - 0.004, w + 0.05], [from, y - 0.004, w + 0.05]], colour: light })
}
