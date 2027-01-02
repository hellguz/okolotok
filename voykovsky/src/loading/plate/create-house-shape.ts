import { BufferGeometry, Color, Float32BufferAttribute, ShapeUtils, Vector2, Vector3 } from 'three'
import type { HouseData } from '../town-data'
import { birthAt } from './birth-at'

interface Lists { positions: number[]; normals: number[]; walls: number[]; births: number[]; colours: number[] }
interface Corner { point: Vector3; normal: Vector3; wallAt: [number, number, number]; colour: Color }

/** Width of a window with the wall beside it, in metres */
const bay = 3.1

/** All houses in one shape. aWall: bays along the wall, floors up, 1 for walls with windows, number of the house; aBorn: birth, foot, middle x and z */
export function createHouseShape({ houses, radius }: { houses: HouseData[]; radius: number }) {
  const lists: Lists = { positions: [], normals: [], walls: [], births: [], colours: [] }
  for (const [seed, house] of houses.entries()) addHouse({ lists, house, seed, radius })
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(lists.positions, 3))
    .setAttribute('normal', new Float32BufferAttribute(lists.normals, 3))
    .setAttribute('aWall', new Float32BufferAttribute(lists.walls, 4))
    .setAttribute('aBorn', new Float32BufferAttribute(lists.births, 4))
    .setAttribute('aTint', new Float32BufferAttribute(lists.colours, 3))
}

function addHouse({ lists, house, seed, radius }: { lists: Lists; house: HouseData; seed: number; radius: number }) {
  const points = findOutline(house.ring)
  const [low, base, top] = [house.low / 10 - 1, house.base / 10, (house.base + house.tall) / 10]
  const [x, z] = [0, 1].map((axis) => points.reduce((sum, point) => sum + point[axis], 0) / points.length)
  const birth = [birthAt({ x, z, chance: (seed % 7) / 7, radius }), house.low / 10, x, z]
  const corners = [...listWalls({ points, low, base, top, levels: house.levels, colour: new Color(house.wall) }), ...listRoof({ roof: house.roof, points, top, colour: new Color(house.roofColour) })]
  for (const { point, normal, wallAt, colour } of corners) {
    lists.positions.push(point.x, point.y, point.z)
    lists.normals.push(normal.x, normal.y, normal.z)
    lists.walls.push(...wallAt, seed)
    lists.births.push(...birth)
    lists.colours.push(colour.r, colour.g, colour.b)
  }
}

/** In metres, always the same way round */
function findOutline(ring: [number, number][]) {
  const points = ring.map(([x, z]) => [x / 10, z / 10])
  const area = points.reduce((sum, [x, z], i) => {
    const [nx, nz] = points[(i + 1) % points.length]
    return sum + x * nz - nx * z
  }, 0)
  return area < 0 ? points.reverse() : points
}

function listWalls({ points, low, base, top, levels, colour }: { points: number[][]; low: number; base: number; top: number; levels: number; colour: Color }) {
  const floor = (top - base) / levels
  return points.flatMap(([x, z], i): Corner[] => {
    const [nx, nz] = points[(i + 1) % points.length]
    const length = Math.hypot(nx - x, nz - z)
    if (length < 0.05) return []
    const normal = new Vector3((nz - z) / length, 0, -(nx - x) / length)
    const bays = length < 2 ? 0 : Math.max(Math.round(length / bay), 1)
    return [[0, low], [1, top], [1, low], [0, low], [0, top], [1, top]].map(([side, y]) => ({ point: new Vector3(side ? nx : x, y, side ? nz : z), normal, wallAt: [bays * side, (y - base) / floor, bays ? 1 : 0], colour }))
  })
}

/** The roof of the data, or a flat one for houses cut by the edge of the plate */
function listRoof({ roof, points, top, colour }: { roof: number[]; points: number[][]; top: number; colour: Color }) {
  const places = roof.length > 0
    ? Array.from({ length: roof.length / 3 }, (_, i) => new Vector3(roof[i * 3] / 10, top + roof[i * 3 + 1] / 10, roof[i * 3 + 2] / 10))
    : ShapeUtils.triangulateShape(points.map(([x, z]) => new Vector2(x, z)), []).flatMap((triangle) => triangle.map((at) => new Vector3(points[at][0], top, points[at][1])))
  return Array.from({ length: places.length / 3 }, (_, i) => places.slice(i * 3, i * 3 + 3)).flatMap(([a, b, c]): Corner[] => {
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    const isDown = normal.y < 0
    if (isDown) normal.negate()
    return (isDown ? [a, c, b] : [a, b, c]).map((point) => ({ point, normal, wallAt: [0, 0, 0], colour }))
  })
}
