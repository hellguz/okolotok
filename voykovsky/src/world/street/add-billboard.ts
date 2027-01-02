import { Color } from 'three/webgpu'
import { advertDesigns } from '../../materials/advert-designs'
import type { Spot } from './spot'

export type BillboardKind = 'billboard' | 'billboard-led' | 'city-panel' | 'advert-column'

const steel = new Color('#a9adae')
const dark = new Color('#26292b')
const hatTile = new Color('#4a4f52')
const ledBack = new Color('#7f8fa3')
const ribs = [-2.2, -1.1, 0, 1.1, 2.2]
const columnFaces = 3
const facePieces = 6

/** Every format of outdoor advertising; design is the first poster, without one the place picks it */
export function addBillboard({ spot, kind, design = pickDesign(spot) }: { spot: Spot; kind: BillboardKind; design?: number }) {
  if (kind === 'billboard') addBoard({ spot, design })
  if (kind === 'billboard-led') addLedBoard({ spot, design })
  if (kind === 'city-panel') addCityPanel({ spot, design })
  if (kind === 'advert-column') addColumn({ spot, design })
}

function pickDesign({ origin }: Spot) {
  return Math.abs(Math.round(origin.x * 7 + origin.z * 13)) % advertDesigns.wide.length
}

/** Paper board of 6 by 3 metres on one post, with a poster on both sides */
function addBoard({ spot, design }: { spot: Spot; design: number }) {
  addPost(spot)
  spot.box({ material: 'metal', min: [-3.08, 4.95, -0.2], max: [3.08, 8.05, 0.2], colour: dark })
  spot.advert({ shape: 'wide', design, from: [-3, 5.02], to: [3, 7.98], depth: 0.21 })
  spot.advert({ shape: 'wide', design: design + 3, from: [-3, 5.02], to: [3, 7.98], depth: -0.21, isBack: true })
}

/** Screen in a deep case; its plain ribbed back shows on the avenue in photo 880962516102003 */
function addLedBoard({ spot, design }: { spot: Spot; design: number }) {
  addPost(spot)
  spot.box({ material: 'metal', min: [-3.1, 4.9, -0.28], max: [3.1, 8.1, 0.16], colour: ledBack })
  for (const u of ribs) spot.box({ material: 'metal', min: [u - 0.03, 4.95, -0.33], max: [u + 0.03, 8.05, -0.28], colour: steel })
  for (const y of [5.5, 6.5, 7.5]) spot.box({ material: 'metal', min: [-3.05, y - 0.03, -0.32], max: [3.05, y + 0.03, -0.28], colour: steel })
  spot.advert({ shape: 'wide', design, from: [-3, 5], to: [3, 8], depth: 0.17 })
}

function addPost(spot: Spot) {
  spot.box({ material: 'plaster', min: [-0.6, -0.3, -0.6], max: [0.6, 0.12, 0.6], colour: steel })
  spot.tube({ material: 'metal', path: [[0, 0, 0], [0, 5.2, 0]], radii: [0.2, 0.18], sides: 12, colour: steel })
  for (const u of [-1.8, 1.8]) spot.tube({ material: 'metal', path: [[0, 4.6, 0], [u, 5, 0]], radii: [0.07, 0.06], sides: 6, colour: steel })
}

/** Panel of 1.2 by 1.8 metres in a case on a foot */
function addCityPanel({ spot, design }: { spot: Spot; design: number }) {
  spot.box({ material: 'metal', min: [-0.45, -0.2, -0.09], max: [0.45, 0.62, 0.09], colour: dark })
  spot.box({ material: 'metal', min: [-0.7, 0.6, -0.12], max: [0.7, 2.62, 0.12], colour: hatTile })
  spot.advert({ shape: 'tall', design, from: [-0.6, 0.71], to: [0.6, 2.51], depth: 0.125 })
  spot.advert({ shape: 'tall', design: design + 3, from: [-0.6, 0.71], to: [0.6, 2.51], depth: -0.125, isBack: true })
}

/** Round column under a pointed hat with posters all around */
function addColumn({ spot, design }: { spot: Spot; design: number }) {
  spot.turned({ material: 'metal', at: [0, 0], profile: [[-0.1, 0.72], [0.45, 0.7], [0.5, 0.6], [3, 0.6], [3.05, 0.85], [3.2, 0.85], [3.5, 0.5], [3.85, 0.1], [3.9, 0.14], [4.05, 0.02]], sides: 20, colour: hatTile })
  for (let face = 0; face < columnFaces; face++) spot.wrappedAdvert({ design: design + face * 2, radius: 0.63, y: [0.75, 2.75], from: (face * Math.PI * 2) / columnFaces, angle: ((Math.PI * 2) / columnFaces) * 0.92, pieces: facePieces })
}
