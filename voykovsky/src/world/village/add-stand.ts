import { Color } from 'three/webgpu'
import type { StreetSign } from '../../materials/street-sign-places'
import type { Spot } from '../street/spot'

type StandKind = 'flower-stand' | 'coffee-stand' | 'grill-kiosk' | 'market-stall' | 'taxi-stand'

const looks: Record<'flower-stand' | 'coffee-stand' | 'grill-kiosk', { half: number; depth: number; wall: Color; band: Color; sign: StreetSign }> = {
  'flower-stand': { half: 1.9, depth: 1.3, wall: new Color('#d7dad4'), band: new Color('#2f7a4a'), sign: 'stallFlowers' },
  'coffee-stand': { half: 1.2, depth: 1, wall: new Color('#4a3a30'), band: new Color('#2b2320'), sign: 'stallCoffee' },
  'grill-kiosk': { half: 2.2, depth: 1.25, wall: new Color('#cfc8b6'), band: new Color('#a8321f'), sign: 'stallGrill' },
}
const steel = new Color('#a9adae')
const dark = new Color('#26292b')
const pane = new Color('#1c252c')
const white = new Color('#dcdcd6')
const crate = new Color('#8d7350')
const yellow = new Color('#e0b32b')
const stem = new Color('#3f6b35')
const canvases = ['#2f6b46', '#a8372a', '#2b5a92'].map((colour) => new Color(colour))
const blooms = ['#c8302f', '#e4b02f', '#ece6dc', '#b8497d', '#d9713a', '#7a4a9a'].map((colour) => new Color(colour))
const goods = ['#c43d25', '#d9912b', '#6d8f3a', '#8a5a34', '#b9a45a', '#5c2f45'].map((colour) => new Color(colour))

/** Small trade on a station square: kiosks with a hatch, a covered stall, the post of the taxi rank */
export function addStand({ spot, kind, design }: { spot: Spot; kind: StandKind; design: number }) {
  if (kind === 'taxi-stand') return addTaxiPost(spot)
  if (kind === 'market-stall') return addStall({ spot, design })
  addHatchKiosk({ spot, kind })
  if (kind === 'flower-stand') for (const [i, u] of [-1.6, -1.15, -0.7, 0.75, 1.2, 1.65].entries()) addBucket({ spot, at: [u, 1.65 + (i % 2) * 0.3], index: i })
}

function addHatchKiosk({ spot, kind }: { spot: Spot; kind: keyof typeof looks }) {
  const { half: w, depth: d, wall, band, sign } = looks[kind]
  spot.box({ material: 'wornConcrete', min: [-w - 0.05, -0.3, -d - 0.05], max: [w + 0.05, 0.1, d + 0.05], colour: steel })
  spot.box({ material: 'cassette', min: [-w, 0.1, -d], max: [w, 2.5, d], colour: wall })
  spot.box({ material: 'metal', min: [-w - 0.12, 2.38, -d - 0.1], max: [w + 0.12, 2.98, d + 0.22], colour: band })
  spot.sign({ name: sign, from: [-0.52, 2.4], to: [0.52, 2.96], depth: d + 0.225 })
  const [a, b] = [-w + 0.2, w - 1]
  spot.quad({ material: 'darkGlass', corners: [[a, 1.02, d + 0.012], [b, 1.02, d + 0.012], [b, 2.2, d + 0.012], [a, 2.2, d + 0.012]], colour: pane })
  const panes = Math.max(Math.round((b - a) / 0.8), 1)
  for (let i = 0; i <= panes; i++) spot.box({ material: 'metal', min: [a + ((b - a) * i) / panes - 0.025, 0.98, d], max: [a + ((b - a) * i) / panes + 0.025, 2.24, d + 0.045], colour: dark })
  for (const y of [0.98, 2.19]) spot.box({ material: 'metal', min: [a, y, d], max: [b, y + 0.05, d + 0.045], colour: dark })
  spot.box({ material: 'metal', min: [a - 0.05, 0.92, d], max: [b + 0.05, 0.96, d + 0.32], colour: steel })
  // door beside the hatch and the unit of the air conditioner on the end
  spot.box({ material: 'metal', min: [w - 0.86, 0.1, d], max: [w - 0.1, 2.12, d + 0.03], colour: wall.clone().multiplyScalar(0.8) })
  spot.box({ material: 'metal', min: [w - 0.78, 1.02, d + 0.03], max: [w - 0.74, 1.18, d + 0.07], colour: steel })
  spot.box({ material: 'metal', min: [w, 1.55, -0.4], max: [w + 0.3, 2.1, 0.4], colour: white })
  spot.box({ material: 'metal', min: [w + 0.3, 1.62, -0.28], max: [w + 0.31, 2.03, 0.13], colour: dark })
  if (kind === 'grill-kiosk') spot.tube({ material: 'metal', path: [[-w + 0.5, 2.9, -0.5], [-w + 0.5, 3.75, -0.5]], radii: [0.12, 0.12], sides: 10, colour: steel })
}

/** Bucket of cut flowers */
function addBucket({ spot, at: [u, w], index }: { spot: Spot; at: [number, number]; index: number }) {
  spot.turned({ material: 'metal', at: [u, w], profile: [[0, 0.1], [0.32, 0.14], [0.32, 0.12]], sides: 10, colour: index % 2 ? dark : white })
  spot.turned({ material: 'hedge', at: [u, w], profile: [[0.28, 0.1], [0.5, 0.17], [0.58, 0.05]], sides: 7, colour: stem })
  for (let i = 0; i < 9; i++) {
    const turn = i * 2.4
    const reach = 0.06 * Math.sqrt(i)
    const place: [number, number] = [u + Math.cos(turn) * reach, w + Math.sin(turn) * reach]
    const y = 0.6 - reach * 0.5
    spot.turned({ material: 'metal', at: place, profile: [[y - 0.05, 0.01], [y, 0.045], [y + 0.035, 0.03], [y + 0.04, 0.001]], sides: 6, colour: blooms[(index + (i % 3 ? 0 : 1)) % blooms.length] })
  }
}

/** Counter with crates of fruit under a canvas roof on a steel frame */
function addStall({ spot, design }: { spot: Spot; design: number }) {
  const canvas = canvases[design % canvases.length]
  const [w, d] = [1.5, 1]
  for (const u of [-w, w]) for (const at of [-d, d]) spot.box({ material: 'metal', min: [u - 0.02, -0.1, at - 0.02], max: [u + 0.02, at > 0 ? 2.15 : 2.5, at + 0.02], colour: steel })
  const [low, high] = [2.1, 2.62]
  for (const under of [0, 0.02]) {
    const [a, b] = under ? [-w - 0.15, w + 0.15] : [w + 0.15, -w - 0.15]
    spot.quad({ material: 'plaster', corners: [[a, low + under, d + 0.35], [b, low + under, d + 0.35], [b, high + under, -d - 0.1], [a, high + under, -d - 0.1]], colour: canvas })
  }
  // hanging edge cut into tongues
  for (let i = 0; i < 11; i++) {
    const u = -w - 0.15 + (i * (w * 2 + 0.3)) / 11
    const next = u + (w * 2 + 0.3) / 11
    spot.slab({ material: 'plaster', outline: [[u, low + 0.02], [u, low - 0.13], [(u + next) / 2, low - 0.2], [next, low - 0.13], [next, low + 0.02]], from: d + 0.34, to: d + 0.352, colour: i % 2 ? white : canvas })
  }
  spot.quad({ material: 'plaster', corners: [[-w, 0, -d], [w, 0, -d], [w, high - 0.05, -d], [-w, high - 0.05, -d]], colour: canvas })
  spot.quad({ material: 'plaster', corners: [[w, 0, -d - 0.01], [-w, 0, -d - 0.01], [-w, high - 0.05, -d - 0.01], [w, high - 0.05, -d - 0.01]], colour: canvas })
  spot.box({ material: 'boards', min: [-w + 0.05, 0.02, -0.1], max: [w - 0.05, 0.72, 0.75], colour: crate })
  for (let i = 0; i < 6; i++) for (const row of [0, 1]) {
    const [u, near, y] = [-w + 0.08 + i * 0.475, 0.32 - row * 0.46, 0.74 + row * 0.14]
    spot.box({ material: 'boards', min: [u, y - 0.02, near], max: [u + 0.44, y + 0.1, near + 0.42], colour: crate })
    for (let k = 0; k < 12; k++) {
      const at: [number, number] = [u + 0.07 + (k % 4) * 0.1, near + 0.08 + Math.floor(k / 4) * 0.13]
      spot.turned({ material: 'metal', at, profile: [[y + 0.08, 0.045], [y + 0.12, 0.052], [y + 0.16, 0.03], [y + 0.17, 0.001]], sides: 6, colour: goods[(i + row * 2 + design) % goods.length] })
    }
  }
}

function addTaxiPost(spot: Spot) {
  spot.tube({ material: 'metal', path: [[0, -0.3, 0], [0, 2.95, 0]], radii: [0.035, 0.035], sides: 8, colour: steel })
  spot.box({ material: 'metal', min: [-0.5, 2.38, -0.05], max: [0.5, 2.94, 0.05], colour: yellow })
  spot.sign({ name: 'stallTaxi', from: [-0.48, 2.4], to: [0.48, 2.92], depth: 0.055 })
  spot.sign({ name: 'stallTaxi', from: [-0.48, 2.4], to: [0.48, 2.92], depth: -0.055, isBack: true })
}
