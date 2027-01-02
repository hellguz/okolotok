import { Color, Vector3 } from 'three/webgpu'
import type { Face } from '../geometry/face'
import type { Layers } from './add-facade'
import { addWindowUnit } from './add-window-unit'
import type { Area } from './area'
import { groundHeight } from './ground-height'
import { scatter } from './scatter'
import type { SignWall } from './sign-wall'

const soffit = new Color('#b9b6ac')
const pale = new Color('#b5ae9d')
const stripe = new Color('#77746c')
const dark = new Color('#3b3d3e')
const rust = new Color('#6b4a37')
const joint = new Color('#6f6c64')
const plates = ['#b3afa4', '#aeaa9e', '#b8b4a9', '#a9a59a'].map((colour) => new Color(colour))
const plateSize = [1.2, 0.6]
const seam = 0.012
const step = new Color('#a5a29a')
const lowerStorey = 4.3
/** How far the upper storey stands out at its foot and at the roof edge */
const [footOut, roofOut] = [1.1, 2.9]
const bays = 6
/** Lowest window value for a hall without shelves, see pick-window-seed.ts (a guess: what is inside is not visible in photos) */
const foyer = 0.77

/** Street front of the former cinema: a blank tiled storey leaning out over a recessed ground floor (photos 397340648285171 and 254169676487018) */
export function addCinemaFront({ area, layers, face, top, signWall }: { area: Area; layers: Layers; face: Face; top: number; signWall?: SignWall }) {
  const heights = [0, 0.5, 1].map((t) => face.point(face.length * t, 0, 0.5)).map(({ x, z }) => groundHeight({ area, x, z }))
  const low = Math.min(...heights)
  const floor = Math.max(...heights)
  const ceiling = floor + lowerStorey
  addUpperStorey({ layers, face, ceiling, top: top + 0.55 })
  if (signWall) signWall.lean = [ceiling, footOut, top + 0.55, roofOut]
  const width = face.length / bays
  for (let bay = 0; bay < bays; bay++) addBay({ layers, face, from: bay * width, to: (bay + 1) * width, low, ceiling, hasDoor: bay === 3 })
  face.box({ builder: layers.plaster, min: [0, low - 1, -0.2], max: [face.length, floor + 0.12, 0.12], colour: step })
}

function addUpperStorey({ layers, face, ceiling, top }: { layers: Layers; face: Face; ceiling: number; top: number }) {
  const { length } = face
  const [a, b, c, d] = [face.point(0, ceiling, footOut), face.point(length, ceiling, footOut), face.point(length, top, roofOut), face.point(0, top, roofOut)]
  const [a0, b0, c0, d0] = [face.point(0, ceiling, -0.4), face.point(length, ceiling, -0.4), face.point(length, top, -0.4), face.point(0, top, -0.4)]
  const slope = Math.hypot(top - ceiling, roofOut - footOut)
  addPlates({ layers, corners: [a, b, c, d], length, slope })
  addLamps({ layers, face, top })
  layers.plaster.quad(a0, b0, b, a, [0, 0, length, footOut], soffit)
  layers.plaster.quad(d, c, c0, d0, [0, 0, length, roofOut], soffit)
  layers.plaster.quad(a0, a, d, d0, [0, 0, 2, slope], soffit)
  layers.plaster.quad(b, b0, c0, c, [0, 0, 2, slope], soffit)
  layers.plaster.quad(b0, a0, d0, c0, [0, 0, length, slope], soffit)
  // empty frames that are left of the signs
  addSignFrame({ layers, corners: [a, b, c, d], rect: [0.12, 0.29, 0.16, 0.8], columns: 4, rows: 3 })
  addSignFrame({ layers, corners: [a, b, c, d], rect: [0.6, 0.87, 0.12, 0.88], columns: 5, rows: 4 })
}

/** Smooth plates with open joints on the leaning wall, each a little different in tone */
function addPlates({ layers, corners: [a, b, c, d], length, slope }: { layers: Layers; corners: Vector3[]; length: number; slope: number }) {
  const out = new Vector3().crossVectors(new Vector3().subVectors(b, a), new Vector3().subVectors(d, a)).normalize().multiplyScalar(0.025)
  const spot = (u: number, v: number) => a.clone().lerp(b, u / length).lerp(d.clone().lerp(c, u / length), v / slope)
  layers.plaster.quad(a, b, c, d, [0, 0, length, slope], joint)
  const [columns, rows] = [Math.round(length / plateSize[0]), Math.round(slope / plateSize[1])]
  const [wide, tall] = [length / columns, slope / rows]
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const [u0, u1, v0, v1] = [column * wide + seam, (column + 1) * wide - seam, row * tall + seam, (row + 1) * tall - seam]
      const colour = plates[Math.floor(scatter(column, row) * plates.length)]
      layers.plaster.quad(spot(u0, v0).add(out), spot(u1, v0).add(out), spot(u1, v1).add(out), spot(u0, v1).add(out), [u0, v0, u1, v1], colour)
    }
  }
}

/** Floodlight arms that reach out over the roof edge */
function addLamps({ layers, face, top }: { layers: Layers; face: Face; top: number }) {
  const count = Math.round(face.length / 3.4)
  for (let i = 0; i < count; i++) {
    const u = ((i + 0.5) * face.length) / count
    layers.metal.tube({ path: [face.point(u, top - 0.1, roofOut - 0.3), face.point(u, top + 0.35, roofOut + 0.1), face.point(u, top + 0.3, roofOut + 1.1)], radii: [0.03, 0.03, 0.03], sides: 4, colour: dark })
    face.box({ builder: layers.metal, min: [u - 0.16, top + 0.16, roofOut + 1], max: [u + 0.16, top + 0.32, roofOut + 1.22], colour: dark })
  }
}

/** Grid of thin bars lying on the leaning wall; rect holds shares of its width and height */
function addSignFrame({ layers, corners: [a, b, c, d], rect: [u0, u1, v0, v1], columns, rows }: { layers: Layers; corners: Vector3[]; rect: number[]; columns: number; rows: number }) {
  const out = new Vector3().crossVectors(new Vector3().subVectors(b, a), new Vector3().subVectors(d, a)).normalize().multiplyScalar(0.07)
  const spot = (u: number, v: number) => a.clone().lerp(b, u).lerp(d.clone().lerp(c, u), v).add(out)
  for (let i = 0; i <= columns; i++) {
    const u = u0 + ((u1 - u0) * i) / columns
    layers.metal.tube({ path: [spot(u, v0), spot(u, v1)], radii: [0.045, 0.045], sides: 4, colour: rust })
  }
  for (let i = 0; i <= rows; i++) {
    const v = v0 + ((v1 - v0) * i) / rows
    layers.metal.tube({ path: [spot(u0, v), spot(u1, v)], radii: [0.045, 0.045], sides: 4, colour: rust })
  }
}

function addBay({ layers, face, from, to, low, ceiling, hasDoor }: { layers: Layers; face: Face; from: number; to: number; low: number; ceiling: number; hasDoor: boolean }) {
  const [u0, u1] = [from + 0.75, to - 0.75]
  const [y0, y1] = [ceiling - lowerStorey + (hasDoor ? 0.12 : 0.9), ceiling - 0.9]
  for (const [a, b] of [[from, u0], [u1, to]]) addStripes({ layers, face, from: a, to: b, low, high: y1 })
  if (!hasDoor) addStripes({ layers, face, from: u0, to: u1, low, high: y0 })
  // ribbed dark band below the overhang
  face.panel({ builder: layers.metal, rect: [from, to, y1, ceiling], uv: [0, 0, 1, 1], colour: stripe })
  for (let u = from + 0.3; u < to; u += 0.6) face.box({ builder: layers.metal, min: [u - 0.05, y1, 0], max: [u + 0.05, ceiling, 0.1], colour: pale })
  addWindowUnit({ layers, face, rect: [u0, u1, y0, y1], d: -0.15, type: 'shopfront', age: 'steel', room: 'shop', seed: foyer + 0.1 * ((from * 0.37) % 1) })
  const columns = hasDoor ? 4 : 5
  for (let i = 0; i <= columns; i++) {
    const u = u0 + ((u1 - u0) * i) / columns
    face.box({ builder: layers.metal, min: [u - 0.05, y0, -0.18], max: [u + 0.05, y1, -0.06], colour: dark })
  }
  for (const share of [0, hasDoor ? 0.72 : 0.5, 1]) {
    const y = y0 + (y1 - y0) * share
    face.box({ builder: layers.metal, min: [u0, y - 0.05, -0.18], max: [u1, y + 0.05, -0.06], colour: dark })
  }
}

/** Alternating rows of pale and dark tiles */
function addStripes({ layers, face, from, to, low, high }: { layers: Layers; face: Face; from: number; to: number; low: number; high: number }) {
  const rows = Math.max(Math.round((high - low) / 0.42), 1)
  const height = (high - low) / rows
  for (let row = 0; row < rows; row++) {
    const y = low + row * height
    face.box({ builder: layers.tile, min: [from, y, -0.2], max: [to, y + height, 0], colour: row % 2 ? stripe : pale })
  }
}
