import { Color } from 'three/webgpu'
import { addBar } from './add-bar'
import type { Point3, Spot } from './spot'

const iron = new Color('#23272a')
const wood = new Color('#8a6442')
const pale = new Color('#d6d2c6')
const stone = new Color('#9b978d')
const pole = new Color('#b08a5a')
const cloths = ['#e6dcc3', '#8f2a26', '#2f4f3a', '#d9d6cc', '#c58a2a'].map((colour) => new Color(colour))
/** Texture places that tell the material which cloth is there in season (above 1) and which out of season */
const [inSeason, outOfSeason] = [[2, 0, 2, 1], [0, 0, 0, 1]]
const ribs = 8
/** Radius of the open parasol, height of its rim and top */
const shade = { reach: 1.45, rim: 2.12, top: 2.62, valance: 0.17 }

/** Height and radius of the ridges and valleys of the folded cloth */
const folded = [[1.22, 0.13, 0.07], [1.6, 0.075, 0.055], [1.72, 0.105, 0.07], [2.3, 0.07, 0.05], [shade.top, 0.03, 0.025]]

/** Round table with four folding chairs; design is the colour of the parasol, 10 and more leaves it out. Out of season the parasol is folded */
export function addCafeTable({ spot, design }: { spot: Spot; design: number }) {
  spot.turned({ material: 'metal', at: [0, 0], profile: [[0.7, 0.33], [0.715, 0.36], [0.735, 0.36], [0.74, 0.34], [0.742, 0.002]], sides: 20, colour: pale })
  spot.turned({ material: 'metal', at: [0, 0], profile: [[0.02, 0.04], [0.7, 0.032]], sides: 8, colour: iron })
  for (let i = 0; i < 3; i++) {
    const [s, c] = [Math.sin((i / 3) * Math.PI * 2), Math.cos((i / 3) * Math.PI * 2)]
    spot.tube({ material: 'metal', path: [[0, 0.16, 0], [s * 0.15, 0.1, c * 0.15], [s * 0.3, 0.02, c * 0.3]], radii: [0.02, 0.018, 0.02], sides: 6, colour: iron })
  }
  const seed = Math.abs(Math.round(spot.origin.x * 5 + spot.origin.z * 11))
  for (let i = 0; i < 4; i++) addChair({ spot, turn: (i / 4 + 0.125) * Math.PI * 2 + ((seed + i * 3) % 5) * 0.06 - 0.12, reach: 0.62 + ((seed + i) % 3) * 0.05 })
  if (design < 10) addParasol({ spot, cloth: cloths[design % cloths.length] })
}

/** Folding chair of flat iron and wooden slats that looks at the table */
function addChair({ spot, turn, reach }: { spot: Spot; turn: number; reach: number }) {
  for (const a of [-0.19, 0.19]) {
    addBar({ spot, from: put({ turn, reach, p: [a, 0, 0.2] }), to: put({ turn, reach, p: [a, 0.86, -0.27] }), across: put({ turn, reach: 0, p: [0, 1, 0.5] }), wide: 0.022, thick: 0.01, colour: iron })
    addBar({ spot, from: put({ turn, reach, p: [a * 0.9, 0, -0.24] }), to: put({ turn, reach, p: [a * 0.9, 0.45, 0.17] }), across: put({ turn, reach: 0, p: [0, 1, 0.5] }), wide: 0.022, thick: 0.01, colour: iron })
  }
  for (const w of [0.16, 0.09, 0.02, -0.05]) addBar({ spot, from: put({ turn, reach, p: [-0.21, 0.455, w - 0.02] }), to: put({ turn, reach, p: [0.21, 0.455, w - 0.02] }), across: put({ turn, reach: 0, p: [0, 0, 1] }), wide: 0.052, thick: 0.016, colour: wood })
  for (const [y, w] of [[0.68, -0.165], [0.8, -0.23]]) addBar({ spot, from: put({ turn, reach, p: [-0.21, y, w] }), to: put({ turn, reach, p: [0.21, y, w] }), across: put({ turn, reach: 0, p: [0, 1, -0.55] }), wide: 0.07, thick: 0.014, colour: wood })
}

/** From metres to the right, up and towards the table to metres of the object */
function put({ turn, reach, p: [a, y, b] }: { turn: number; reach: number; p: Point3 }): Point3 {
  const [s, c] = [Math.sin(turn), Math.cos(turn)]
  return [s * (reach - b) - c * a, y, c * (reach - b) + s * a]
}

function addParasol({ spot, cloth }: { spot: Spot; cloth: Color }) {
  const { reach, rim, top, valance } = shade
  spot.turned({ material: 'plinth', at: [0, 0], profile: [[-0.05, 0.27], [0.06, 0.27], [0.08, 0.24], [0.085, 0.04]], sides: 16, colour: stone })
  spot.turned({ material: 'metal', at: [0, 0], profile: [[0, 0.024], [top + 0.05, 0.022], [top + 0.09, 0.035], [top + 0.14, 0.002]], sides: 8, colour: pole })
  for (let i = 0; i < ribs; i++) {
    const [a, b] = [i, i + 1].map((k): [number, number] => [Math.sin((k / ribs) * Math.PI * 2), Math.cos((k / ribs) * Math.PI * 2)])
    const [low, high]: Point3[][] = [[[a[0] * reach, rim, a[1] * reach], [b[0] * reach, rim, b[1] * reach]], [[a[0] * 0.03, top, a[1] * 0.03], [b[0] * 0.03, top, b[1] * 0.03]]]
    // the cloth hangs a little between the ribs
    const sag = [a, b].map(([u, w]): Point3 => [u * reach * 0.5, rim + (top - rim) * 0.44, w * reach * 0.5])
    spot.quad({ material: 'parasol', corners: [low[0], low[1], sag[1], sag[0]], uv: inSeason, colour: cloth })
    spot.quad({ material: 'parasol', corners: [sag[0], sag[1], high[1], high[0]], uv: inSeason, colour: cloth })
    spot.quad({ material: 'parasol', corners: [[low[0][0], rim - valance, low[0][2]], [low[1][0], rim - valance, low[1][2]], low[1], low[0]], uv: inSeason, colour: cloth })
    addRib({ spot, tip: low[0] })
    addFold({ spot, i, cloth })
  }
}

function addRib({ spot, tip: [u, y, w] }: { spot: Spot; tip: Point3 }) {
  const along = [0, 0.33, 0.66, 1].map((share): Point3 => [u * share, shade.top - 0.02 + (y - shade.top) * share, w * share])
  for (const side of [-0.008, 0.008]) spot.quad({ material: 'parasol', corners: [along[0], along[3], [along[3][0], along[3][1] - 0.02, along[3][2] + side], [along[0][0], along[0][1] - 0.03, along[0][2] + side]], uv: inSeason, colour: pole })
}

/** One of the pleats of the closed cloth, tied in the middle */
function addFold({ spot, i, cloth }: { spot: Spot; i: number; cloth: Color }) {
  for (const k of [i * 2, i * 2 + 1]) for (let row = 1; row < folded.length; row++) spot.quad({ material: 'parasol', corners: [onFold({ row: row - 1, k }), onFold({ row: row - 1, k: k + 1 }), onFold({ row, k: k + 1 }), onFold({ row, k })], uv: outOfSeason, colour: cloth })
}

function onFold({ row, k }: { row: number; k: number }): Point3 {
  const [y, ridge, valley] = folded[row]
  const radius = k % 2 ? valley : ridge
  const angle = (k / (ribs * 2)) * Math.PI * 2
  return [Math.sin(angle) * radius, y, Math.cos(angle) * radius]
}
