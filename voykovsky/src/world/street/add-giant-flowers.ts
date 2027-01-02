import { Color } from 'three/webgpu'
import type { Point3, Spot } from './spot'

const petals = ['#e58fb4', '#d9789f', '#eda6c3', '#cf6a94'].map((colour) => new Color(colour))
const stems = ['#4f7a2e', '#3f6a28', '#5d8a38'].map((colour) => new Color(colour))
const tub = new Color('#d8508f')
const oak = new Color('#9a6b3f')
const darkGlass = new Color('#1d2022')
const deck = new Color('#6f6156')
const signPink = new Color('#c0267f')
const tablePink = new Color('#c93a80')
/** Round sign on an arm at the corner: metres to the right, up and out of the wall */
const disc = { u: 2.05, y: 3.85, w: 0.72, radius: 0.31 }

/** Flowers of pink foil, taller than people: a garland with a door below it, or a tub of tulips */
export function addGiantFlowers({ spot, isTub }: { spot: Spot; isTub: boolean }) {
  if (isTub) return addTulipTub(spot)
  spot.box({ material: 'metal', min: [-1.3, 0, 0], max: [-0.28, 2.5, 0.05], colour: oak })
  spot.box({ material: 'metal', min: [-1.2, 0.12, 0.05], max: [-0.38, 2.4, 0.06], colour: darkGlass })
  // shop window beside the door
  spot.box({ material: 'metal', min: [-0.24, 0.85, 0], max: [1.5, 2.8, 0.05], colour: oak })
  spot.box({ material: 'metal', min: [-0.16, 0.93, 0.05], max: [1.42, 2.72, 0.06], colour: darkGlass })
  spot.box({ material: 'deck', min: [-1.9, -0.05, 0], max: [5.9, 0.06, 2.1], colour: deck })
  addRoundSign(spot)
  for (const u of [3.5, 5.1]) addPinkTable({ spot, u, w: 0.9 })
  for (let i = 0; i < 9; i++) addFlower({ spot, at: [-1.62 + share(i) * 0.3, 0.95 + i * 0.3, 0.2], size: 0.36, seed: i * 11 })
  for (let i = 0; i < 24; i++) addFlower({ spot, at: [-1.55 + (i % 12) * 0.29, 2.85 + Math.floor(i / 12) * 0.48 + share(i) * 0.15, 0.24], size: 0.38, seed: 100 + i * 11 })
  for (let i = 0; i < 6; i++) addLeaf({ spot, from: [-1.72 + i * 0.09, 0, 0.14], to: [-1.8 + i * 0.13, 0.95, 0.2], colour: stems[i % stems.length] })
}

/** Disc across the wall, so that walkers along the street see its faces; the letters come from the sign data */
function addRoundSign(spot: Spot) {
  const { u, y, w, radius } = disc
  spot.box({ material: 'metal', min: [u - 0.03, y - 0.15, 0], max: [u + 0.03, y + 0.15, w - radius + 0.06], colour: signPink })
  spot.tube({ material: 'metal', path: [[u - 0.05, y, w], [u - 0.049, y, w], [u + 0.049, y, w], [u + 0.05, y, w]], radii: [0.002, radius, radius, 0.002], sides: 28, colour: signPink })
}

/** Round table on one leg with a chair on both sides */
function addPinkTable({ spot, u, w }: { spot: Spot; u: number; w: number }) {
  spot.turned({ material: 'metal', at: [u, w], profile: [[0.06, 0.25], [0.09, 0.24], [0.1, 0.05], [0.74, 0.05], [0.75, 0.34], [0.78, 0.34], [0.785, 0.003]], sides: 18, colour: tablePink })
  for (const side of [-1, 1]) {
    const seat = u + side * 0.62
    spot.box({ material: 'metal', min: [seat - 0.21, 0.48, w - 0.21], max: [seat + 0.21, 0.51, w + 0.21], colour: tablePink })
    const back = seat + side * 0.2
    for (const y of [0.62, 0.72, 0.82]) spot.box({ material: 'metal', min: [back - 0.012, y, w - 0.21], max: [back + 0.012, y + 0.05, w + 0.21], colour: tablePink })
    for (const a of [-0.19, 0.19]) for (const b of [-0.19, 0.19]) spot.tube({ material: 'metal', path: [[seat + a, 0.06, w + b], [seat + a, a * side > 0 ? 0.88 : 0.5, w + b]], radii: [0.013, 0.013], sides: 5, colour: tablePink })
  }
}

function addTulipTub(spot: Spot) {
  spot.box({ material: 'plaster', min: [-0.5, -0.05, -0.32], max: [0.5, 0.52, 0.32], colour: tub })
  for (let i = 0; i < 7; i++) {
    const [u, w] = [(i % 4) * 0.27 - 0.4, i < 4 ? 0.14 : -0.16]
    const head: Point3 = [u * 1.35, 1.35 + share(i * 3) * 0.75, w * 1.3]
    spot.tube({ material: 'plaster', path: [[u * 0.7, 0.45, w], head], radii: [0.025, 0.02], sides: 5, colour: stems[1] })
    addLeaf({ spot, from: [u * 0.8, 0.5, w], to: [u * 1.3 + share(i) * 0.2, 1.25, w * 1.6], colour: stems[i % stems.length] })
    addFlower({ spot, at: head, size: 0.3, seed: 500 + i * 11 })
  }
}

/** Open head of loose petals round its middle */
function addFlower({ spot, at: [u, y, w], size, seed }: { spot: Spot; at: Point3; size: number; seed: number }) {
  for (let i = 0; i < 7; i++) {
    const turn = (i / 7) * Math.PI * 2 + share(seed + i) * 0.7
    const [c, s, lift] = [Math.cos(turn), Math.sin(turn), 0.05 + share(seed + i * 1.7) * 0.22]
    const corner = (along: number, aside: number, out: number): Point3 => [u + (c * along - s * aside) * size, y + (s * along + c * aside) * size, w + out]
    addSheet({ spot, corners: [corner(0.05, -0.2, 0.12), corner(0.75, -0.5, lift), corner(1, 0.15, lift * 0.5), corner(0.35, 0.5, 0.16)], colour: petals[(i + Math.floor(share(seed) * 4)) % petals.length] })
  }
}

function addLeaf({ spot, from: [u, y, w], to: [a, b, d], colour }: { spot: Spot; from: Point3; to: Point3; colour: Color }) {
  const middle = (y + b) / 2
  addSheet({ spot, corners: [[u, y, w], [(u + a) / 2 + 0.1, middle, (w + d) / 2], [a, b, d], [(u + a) / 2 - 0.1, middle, (w + d) / 2 + 0.06]], colour })
}

/** Thin sheet that is seen from both sides */
function addSheet({ spot, corners: [a, b, c, d], colour }: { spot: Spot; corners: [Point3, Point3, Point3, Point3]; colour: Color }) {
  spot.quad({ material: 'plaster', corners: [a, b, c, d], colour })
  spot.quad({ material: 'plaster', corners: [b, a, d, c], colour })
}

/** Repeatable value from 0 to 1 */
function share(seed: number) {
  const value = Math.sin(seed * 12.9898 + 4.1) * 43758.5453
  return value - Math.floor(value)
}
