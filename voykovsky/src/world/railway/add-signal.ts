import { Color, Vector3 } from 'three/webgpu'
import type { Area } from '../area'
import { groundHeight } from '../ground-height'
import { Spot } from '../street/spot'
import type { StreetParts } from '../street/street-parts'
import type { RailwaySignal } from './railway'

const black = new Color('#17191a')
const grey = new Color('#8f9597')
const concrete = new Color('#9f9a91')
const plate = new Color('#eceae4')
const off = new Color('#1d2422')
const lampColours = { green: new Color('#27d47a'), yellow: new Color('#ffb52e'), red: new Color('#ff3a22'), blue: new Color('#3b7dff'), white: new Color('#eef4ff') }
type Lamp = keyof typeof lampColours
/** Lamps from top to bottom with the one that is lit, by the design number */
const masts: { lamps: Lamp[]; lit: number }[] = [{ lamps: ['yellow', 'green', 'red', 'white'], lit: 2 }, { lamps: ['yellow', 'green', 'red', 'white'], lit: 1 }, { lamps: ['green', 'red', 'yellow'], lit: 1 }]
const dwarfs: { lamps: Lamp[]; lit: number }[] = [{ lamps: ['blue', 'white'], lit: 0 }, { lamps: ['blue', 'white'], lit: 1 }, { lamps: ['red', 'white'], lit: 0 }]
const pitch = 0.32

/** Light signal; its front faces the trains that come towards it */
export function addSignal({ area, parts, signal: [x, z, angle, kind, design] }: { area: Area; parts: StreetParts; signal: RailwaySignal }) {
  const spot = new Spot({ parts, origin: new Vector3(x, groundHeight({ area, x, z }), z), angle })
  const { lamps, lit } = kind === 'mast' ? masts[design % masts.length] : dwarfs[design % dwarfs.length]
  if (kind === 'dwarf') {
    spot.box({ material: 'plaster', min: [-0.2, -0.1, -0.2], max: [0.2, 0.28, 0.2], colour: concrete })
    return addHead({ spot, bottom: 0.3, lamps, lit, depth: 0 })
  }
  spot.turned({ material: 'metal', at: [0, 0], profile: [[-0.1, 0.2], [0.25, 0.2], [0.27, 0.085], [6.4, 0.07], [6.44, 0]], sides: 12, colour: grey })
  addHead({ spot, bottom: 4.6, lamps, lit, depth: 0.12 })
  spot.box({ material: 'metal', min: [-0.17, 3.2, 0.08], max: [0.17, 3.95, 0.095], colour: plate })
  addLadder(spot)
}

function addHead({ spot, bottom, lamps, lit, depth }: { spot: Spot; bottom: number; lamps: Lamp[]; lit: number; depth: number }) {
  const height = lamps.length * pitch + 0.1
  // rounded board behind the lamps
  const outline = [[-0.2, 0], [0.2, 0], [0.29, 0.1], [0.29, height - 0.1], [0.2, height], [-0.2, height], [-0.29, height - 0.1], [-0.29, 0.1]].map(([u, y]): [number, number] => [u, y + bottom])
  spot.slab({ material: 'metal', outline, from: depth, to: depth + 0.03, colour: black })
  spot.box({ material: 'metal', min: [-0.13, bottom + 0.05, depth - 0.16], max: [0.13, bottom + height - 0.05, depth], colour: black })
  lamps.forEach((lamp, i) => {
    const y = bottom + height - 0.05 - (i + 0.5) * pitch
    addLens({ spot, y, front: depth + 0.05, colour: i === lit ? lampColours[lamp] : off, isLit: i === lit })
    addHood({ spot, y, front: depth + 0.03 })
  })
}

function addLens({ spot, y, front, colour, isLit }: { spot: Spot; y: number; front: number; colour: Color; isLit: boolean }) {
  const outline = Array.from({ length: 12 }, (_, k): [number, number] => [Math.cos((k / 12) * Math.PI * 2) * 0.085, y + Math.sin((k / 12) * Math.PI * 2) * 0.085])
  spot.slab({ material: isLit ? 'glow' : 'metal', outline, from: front - 0.02, to: front, colour })
}

/** Half tube that keeps the sun off the lens, seen from both sides */
function addHood({ spot, y, front }: { spot: Spot; y: number; front: number }) {
  const count = 8
  const bow = Array.from({ length: count + 1 }, (_, k) => ((k / count) * 1.3 - 0.15) * Math.PI)
  for (let k = 0; k < count; k++) for (const isInside of [false, true]) {
    const [a, b] = isInside ? [bow[k + 1], bow[k]] : [bow[k], bow[k + 1]]
    spot.quad({ material: 'metal', corners: [[Math.cos(a) * 0.115, y + Math.sin(a) * 0.115, front + hoodDepth(a)], [Math.cos(a) * 0.115, y + Math.sin(a) * 0.115, front], [Math.cos(b) * 0.115, y + Math.sin(b) * 0.115, front], [Math.cos(b) * 0.115, y + Math.sin(b) * 0.115, front + hoodDepth(b)]], colour: black })
  }
}

/** The hood reaches farthest at its top */
function hoodDepth(angle: number) {
  return 0.09 + Math.max(Math.sin(angle), 0) * 0.14
}

function addLadder(spot: Spot) {
  for (const u of [-0.17, 0.17]) spot.tube({ material: 'metal', path: [[u, 0.1, -0.55], [u, 5.9, -0.2]], radii: [0.016, 0.016], sides: 4, colour: grey })
  for (let y = 0.4; y < 5.8; y += 0.32) spot.tube({ material: 'metal', path: [[-0.17, y, -0.55 + (y - 0.1) * 0.0603], [0.17, y, -0.55 + (y - 0.1) * 0.0603]], radii: [0.01, 0.01], sides: 4, colour: grey })
}
