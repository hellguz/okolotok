import { Color, Mesh, Vector3, type BufferGeometry } from 'three/webgpu'
import { MeshBuilder } from '../geometry/mesh-builder'
import type { Materials } from '../materials/create-materials'
import type { Area, FarHouse, Point2 } from './area'
import { groundHeight } from './ground-height'

/** Metres of wall for one window, and of uv for one window and one storey, as create-far-house-material counts them */
const [windowEvery, unitWidth, unitHeight] = [2.7, 3.2, 3]
/** Faces steeper than this are gables and take the colour of the wall */
const steepest = 0.3
/** Walls go down this far, as the ground may fall away */
const footing = 3
/** uv below zero has no windows */
const blank = [0, -1, 0, -1]
const blankCorners = [0, -1, 0, -1, 0, -1]

/** Brightness against the listed colours, which the textures of the detailed houses darken as well */
const tones = { wall: 0.82, cover: 0.58 }
/** Haze-like loss of colour */
const paler = 0.85

const [first, second, third] = [new Vector3(), new Vector3(), new Vector3()]
const [along, aside] = [new Vector3(), new Vector3()]

/** Houses beyond the mapped area with their own roofs and colours, all in one mesh */
export function createFarHouses({ area, houses, material, geometry = buildFarHouses({ area, houses }) }: { area: Area; houses: FarHouse[]; material: Materials['farHouse']; geometry?: BufferGeometry }) {
  return new Mesh(geometry, material)
}

/** Their shape alone, which a worker can build */
export function buildFarHouses({ area, houses }: { area: Area; houses: FarHouse[] }) {
  const builder = new MeshBuilder()
  const colours = new Map<string, Color>()
  houses.forEach((house, i) => addHouse({ builder, house, colours, start: (i * 37) % 911, ground: groundHeight({ area, x: house.points[0][0], z: house.points[0][1] }) }))
  return builder.build()
}

function addHouse({ builder, house, colours, start, ground }: { builder: MeshBuilder; house: FarHouse; colours: Map<string, Color>; start: number; ground: number }) {
  const { height, points, ridge = [], faces, levels } = house
  const [wall, cover] = [colourOf({ colours, hex: house.wall, tone: tones.wall }), colourOf({ colours, hex: house.cover, tone: tones.cover })]
  const [low, eaves] = [ground - footing, ground + height]
  const toStorey = (levels * unitHeight) / height
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length]
    const windows = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / windowEvery)
    const from = (start + i * 17) * unitWidth
    const uv = levels > 0 && windows > 0 ? [from, -footing * toStorey, from + windows * unitWidth, levels * unitHeight] : blank
    builder.quad(new Vector3(b[0], low, b[1]), new Vector3(a[0], low, a[1]), new Vector3(a[0], eaves, a[1]), new Vector3(b[0], eaves, b[1]), uv, wall)
  })
  const corners = [...points.map(([x, z]): [number, number, number] => [x, z, 0]), ...ridge]
  const order = faces ?? fan(points)
  for (let i = 0; i < order.length; i += 3) {
    place(first, corners[order[i]], eaves)
    place(second, corners[order[i + 1]], eaves)
    place(third, corners[order[i + 2]], eaves)
    const slope = along.subVectors(second, first).cross(aside.subVectors(third, first)).normalize().y
    builder.triangle(first, second, third, slope < steepest ? wall : cover, blankCorners)
  }
}

/** Lid over a plain outline, seen from above */
function fan(points: Point2[]) {
  return points.slice(2).flatMap((_, i) => [0, i + 2, i + 1])
}

function place(corner: Vector3, [x, z, rise]: [number, number, number], eaves: number) {
  corner.set(x, eaves + rise, z)
}

/** One colour object per tone */
function colourOf({ colours, hex, tone }: { colours: Map<string, Color>; hex: string; tone: number }) {
  const name = `${hex} ${tone}`
  const known = colours.get(name)
  if (known) return known
  const colour = new Color(hex)
  const grey = (colour.r + colour.g + colour.b) / 3
  colour.lerp(new Color(grey, grey, grey), 1 - paler).multiplyScalar(tone)
  colours.set(name, colour)
  return colour
}
