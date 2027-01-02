import { Color, Vector3 } from 'three/webgpu'
import { Face } from '../geometry/face'
import { addWindowUnit } from './add-window-unit'
import type { Area, Building } from './area'
import type { Layers } from './facade-job'
import { groundHeight } from './ground-height'

const wall = new Color('#c3c8c3')
const trim = new Color('#e3e4de')
const roof = new Color('#6d6a66')
const bars = new Color('#4c4f51')
const wing = 3
const middle = 4.1

/** Tram pavilion of 1926: low wings, a taller gabled middle, thin overhanging roofs and three tall barred windows */
export function addTramPavilion({ area, layers, building }: { area: Area; layers: Layers; building: Building }) {
  const spots = building.rings[0].points.map(([x, z]) => new Vector3(x, 0, z))
  const ground = Math.min(...spots.map(({ x, z }) => groundHeight({ area, x, z })))
  const faces = spots.map((spot, i) => new Face({ from: spots[(i + 1) % spots.length], to: spot }))
  const longest = Math.max(...faces.map(({ length }) => length))
  faces.forEach((face, i) => {
    const isLong = face.length > longest - 0.3
    const depth = faces[(i + 1) % faces.length].length
    face.panel({ builder: layers.plaster, rect: [0, face.length, ground - 0.5, ground + wing], uv: [0, 0, face.length, wing], colour: wall })
    face.box({ builder: layers.plaster, min: [-0.04, ground - 0.5, 0], max: [face.length + 0.04, ground + 0.35, 0.05], colour: roof })
    if (isLong) addLongSide({ layers, face, ground, depth, hasWindows: i === 0 })
  })
}

function addLongSide({ layers, face, ground, depth, hasWindows }: { layers: Layers; face: Face; ground: number; depth: number; hasWindows: boolean }) {
  const { length } = face
  const [u0, u1] = [length * 0.3, length * 0.7]
  const centre = length / 2
  const [eaves, ridge] = [ground + middle - 0.5, ground + middle + 0.2]
  face.box({ builder: layers.plaster, min: [u0, ground - 0.5, -depth / 2], max: [u1, eaves, 0.12], colour: wall })
  layers.plaster.triangle(face.point(u0, eaves, 0.12), face.point(u1, eaves, 0.12), face.point(centre, ridge, 0.12), wall)
  for (const [from, to] of [[-0.35, u0], [u1, length + 0.35]]) layers.roofMetal.quad(face.point(from, ground + wing, 0.4), face.point(to, ground + wing, 0.4), face.point(to, ground + wing + 0.35, -depth / 2), face.point(from, ground + wing + 0.35, -depth / 2), [0, 0, to - from, 1.5], roof)
  layers.roofMetal.quad(face.point(u0 - 0.3, eaves - 0.05, 0.45), face.point(centre, ridge + 0.08, 0.45), face.point(centre, ridge + 0.08, -depth / 2), face.point(u0 - 0.3, eaves - 0.05, -depth / 2), [0, 0, 1.5, 1.5], roof)
  layers.roofMetal.quad(face.point(centre, ridge + 0.08, 0.45), face.point(u1 + 0.3, eaves - 0.05, 0.45), face.point(u1 + 0.3, eaves - 0.05, -depth / 2), face.point(centre, ridge + 0.08, -depth / 2), [0, 0, 1.5, 1.5], roof)
  for (const [from, to, y] of [[-0.35, u0, ground + wing], [u1, length + 0.35, ground + wing]]) face.box({ builder: layers.plaster, min: [from, y - 0.14, 0], max: [to, y, 0.4], colour: trim })
  layers.plaster.tube({ path: [0, 0.3, 0.35, 2.9, 2.95, 3.2].map((rise) => face.point(centre + (hasWindows ? 0.95 : 0), ground + rise, 0.12)), radii: [0.2, 0.2, 0.14, 0.12, 0.2, 0.2], sides: 10, colour: trim })
  if (!hasWindows) return
  for (const at of [length * 0.15, centre, length * 0.85]) {
    const d = at === centre ? 0.13 : 0.01
    const [a, b, low, high] = [at - 0.5, at + 0.5, ground + 0.9, ground + 2.6]
    addWindowUnit({ layers, face, rect: [a, b, low, high], d, room: 'office', seed: 0.3 })
    for (const [from, to] of [[a - 0.12, a], [b, b + 0.12]]) face.box({ builder: layers.plaster, min: [from, low - 0.1, 0], max: [to, high + 0.12, d + 0.06], colour: trim })
    face.box({ builder: layers.plaster, min: [a, high, 0], max: [b, high + 0.12, d + 0.06], colour: trim })
    for (let k = 0; k <= 5; k++) face.panel({ builder: layers.metal, rect: [a + k * 0.2 - 0.012, a + k * 0.2 + 0.012, low, high], d: d + 0.05, uv: [0, 0, 1, 1], colour: bars })
  }
}
