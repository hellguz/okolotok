import { Color } from 'three/webgpu'
import type { Spot } from './spot'

export type YardItemKind = 'white-bench' | 'vent-column' | 'green-block' | 'stone-sphere' | 'half-sphere' | 'swing-bin' | 'notice' | 'wire-pole' | 'trunk-wrap' | 'striped-post' | 'lime-foot'

const white = new Color('#dcdcd6')
const iron = new Color('#33383b')
const ventGreen = new Color('#3c6b50')
const ventShade = new Color('#1c2a22')
const blockGreen = new Color('#4d7a5c')
/** Rough red-brown granite */
const granite = new Color('#6a5a59')
const binGreen = new Color('#1f7a4a')
const binRim = new Color('#d8dad2')
const concrete = new Color('#a8a69e')
const oldConcrete = new Color('#85837a')
const noticeYellow = new Color('#d9b83a')
const ink = new Color('#3a3a36')
const zinc = new Color('#9a9c98')
const poleGrey = new Color('#666864')
const oldPaint = new Color('#c9ccc6')
const stencilRed = new Color('#a03a32')
const wrap = new Color('#c3c4bf')
const lime = new Color('#c9c8c0')
const warning = [new Color('#d6a922'), new Color('#1f2020')]
/** Height of whitewash on a pole and half its sides at the ground and there, a little more than those of the concrete pole in add-village-pole.ts */
const limed = { height: 1.15, low: [0.137, 0.107], high: [0.132, 0.104] }
/** Height and depth of every slat of the curved bench */
const slats = [[0.45, 0.24], [0.44, 0.12], [0.43, 0], [0.43, -0.12], [0.55, -0.22], [0.67, -0.25], [0.79, -0.28]]

/** Furniture between houses, photos 293391908936329, 658125242237916 and 261750362107198 */
export function addYardItem({ spot, kind, design }: { spot: Spot; kind: YardItemKind; design?: number }) {
  if (kind === 'white-bench') addWhiteBench(spot)
  if (kind === 'vent-column') addVentColumn(spot)
  if (kind === 'green-block') addGreenBlock(spot)
  if (kind === 'stone-sphere') addStoneSphere(spot)
  if (kind === 'half-sphere') addHalfSphere(spot, design)
  if (kind === 'swing-bin') addSwingBin(spot)
  if (kind === 'notice') addNotice(spot)
  if (kind === 'wire-pole') addWirePole(spot)
  if (kind === 'trunk-wrap') addTrunkWrap(spot)
  if (kind === 'striped-post') addStripedPost(spot)
  if (kind === 'lime-foot') addLimeFoot(spot)
}

function addWhiteBench(spot: Spot) {
  for (const u of [-0.8, 0.8]) {
    spot.tube({ material: 'metal', path: [[u, -0.1, 0.2], [u, 0.42, 0.24], [u, 0.4, -0.14], [u, 0.82, -0.3]], radii: [0.025, 0.025, 0.025, 0.02], sides: 6, colour: iron })
    spot.tube({ material: 'metal', path: [[u, 0.4, -0.1], [u, -0.1, -0.28]], radii: [0.025, 0.025], sides: 6, colour: iron })
  }
  for (const [y, w] of slats) {
    const isSeat = y < 0.5
    spot.box({ material: 'metal', min: [-0.92, y, w - (isSeat ? 0.05 : 0.015)], max: [0.92, y + (isSeat ? 0.03 : 0.095), w + (isSeat ? 0.05 : 0.015)], colour: white })
  }
}

/** Cellar vent: a wide foot, a round body and a slotted head under a rim */
function addVentColumn(spot: Spot) {
  spot.turned({ material: 'metal', at: [0, 0], profile: [[-0.2, 0.35], [0.24, 0.35], [0.3, 0.25], [0.86, 0.25], [0.89, 0.28], [0.93, 0.28], [0.93, 0.23], [1.2, 0.23], [1.2, 0.27], [1.25, 0.27], [1.3, 0.02]], sides: 16, colour: ventGreen })
  for (let i = 0; i < 10; i++) {
    const [u, w] = [Math.sin((i * Math.PI) / 5) * 0.222, Math.cos((i * Math.PI) / 5) * 0.222]
    spot.box({ material: 'metal', min: [u - 0.024, 0.96, w - 0.024], max: [u + 0.024, 1.17, w + 0.024], colour: ventShade })
  }
}

function addGreenBlock(spot: Spot) {
  spot.box({ material: 'plaster', min: [-0.6, -0.2, -0.3], max: [0.6, 0.55, 0.3], colour: blockGreen })
}

function addStoneSphere(spot: Spot) {
  spot.box({ material: 'plaster', min: [-0.28, -0.15, -0.28], max: [0.28, 0.24, 0.28], colour: granite })
  // the ball sinks a little into its base
  const profile = Array.from({ length: 17 }, (_, i): [number, number] => [0.52 - Math.cos((i / 16) * Math.PI) * 0.31, Math.max(Math.sin((i / 16) * Math.PI) * 0.31, 0.004)])
  spot.round({ material: 'plaster', profile, sides: 28, colour: granite })
}

/** Design 1 is grey old concrete, photo 2885058095093944 */
function addHalfSphere(spot: Spot, design = 0) {
  spot.round({ material: 'plaster', profile: [[-0.1, 0.25], [0.03, 0.25], [0.09, 0.241], [0.15, 0.212], [0.2, 0.168], [0.235, 0.115], [0.254, 0.058], [0.26, 0.004]], sides: 22, colour: design === 1 ? oldConcrete : concrete })
}

/** Green round bin with a pale rim that tips in a black hoop */
function addSwingBin(spot: Spot) {
  for (const u of [-0.24, 0.24]) spot.tube({ material: 'metal', path: [[u, -0.1, 0], [u, 0.95, 0]], radii: [0.018, 0.018], sides: 6, colour: iron })
  spot.turned({ material: 'metal', at: [0, 0], profile: [[0.3, 0.14], [0.86, 0.21]], sides: 14, colour: binGreen })
  spot.turned({ material: 'metal', at: [0, 0], profile: [[0.86, 0.222], [0.95, 0.222], [0.95, 0.19], [0.4, 0.12]], sides: 14, colour: binRim })
  spot.turned({ material: 'metal', at: [0, 0], profile: [[0.6, 0.235], [0.64, 0.235]], sides: 14, colour: iron })
}

/** Sheet tied to a fence post; its text cannot be read in the photos */
function addNotice(spot: Spot) {
  spot.box({ material: 'metal', min: [-0.085, 1, 0], max: [0.085, 1.43, 0.012], colour: noticeYellow })
  for (const y of [1.35, 1.28, 1.22, 1.16]) spot.box({ material: 'metal', min: [-0.06, y, 0.012], max: [0.06, y + 0.02, 0.014], colour: ink })
}

/** Steel pole that carries wires over the street: thick below, thinner above, with the rest of white paint at the foot */
function addWirePole(spot: Spot) {
  spot.turned({ material: 'metal', at: [0, 0], profile: [[-0.2, 0.155], [2.9, 0.15]], sides: 14, colour: oldPaint })
  spot.turned({ material: 'metal', at: [0, 0], profile: [[2.9, 0.15], [4.95, 0.148], [5, 0.112]], sides: 14, colour: poleGrey })
  spot.turned({ material: 'metal', at: [0, 0], profile: [[5, 0.112], [8.8, 0.1], [8.84, 0.01]], sides: 14, colour: zinc })
  spot.turned({ material: 'metal', at: [0, 0], profile: [[5.86, 0.125], [5.94, 0.125]], sides: 14, colour: poleGrey })
  // the number stencilled on the paint cannot be read
  for (const y of [1.78, 1.9]) spot.box({ material: 'metal', min: [-0.06, y, 0.145], max: [0.05, y + 0.07, 0.156], colour: stencilRed })
}

/** Bandage around the foot of a young tree */
function addTrunkWrap(spot: Spot) {
  spot.turned({ material: 'plaster', at: [0, 0], profile: [[-0.05, 0.075], [0.08, 0.08], [0.2, 0.07]], sides: 9, colour: wrap })
}

/** Steel post in yellow and black rings that keeps buses off a kerb */
function addStripedPost(spot: Spot) {
  for (let i = 0; i < 5; i++) spot.turned({ material: 'metal', at: [0, 0], profile: [[i ? i * 0.17 : -0.1, 0.055], [(i + 1) * 0.17, 0.055]], sides: 12, colour: warning[i % 2] })
  spot.turned({ material: 'metal', at: [0, 0], profile: [[0.85, 0.055], [0.875, 0.035], [0.88, 0.002]], sides: 12, colour: warning[0] })
}

/** Old whitewash around the foot of a square concrete pole */
function addLimeFoot(spot: Spot) {
  const { height, low, high } = limed
  const ring = [[1, 1], [1, -1], [-1, -1], [-1, 1]]
  ring.forEach(([s, t], i) => {
    const [p, q] = ring[(i + 1) % 4]
    spot.quad({ material: 'plaster', corners: [[s * low[0], -0.1, t * low[1]], [p * low[0], -0.1, q * low[1]], [p * high[0], height, q * high[1]], [s * high[0], height, t * high[1]]], colour: lime })
  })
}
