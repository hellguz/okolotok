import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js'
import type { CornerList, TownShape } from '../culling/town-shape'
import { roundPlaces } from './round-places'

/** Shares of a metre to which places are rounded before triangles are joined: every wall, ledge and bar comes with corners of its own, which would hold on to each other's edges otherwise */
const grid = 200

/** Corners and triangles of one light piece, which joinShapes puts together */
export interface LightPart { lists: Record<string, CornerList>; index: Uint32Array }

/** How far a light surface may lie from the full one and how low a triangle may be before it is left out, in metres */
export interface Coarseness { error: number; slim: number }

/** The same surfaces with a few of the triangles, for the distance: walls lose recesses, ledges and bars that are smaller than a dot of the picture there. Every colour is made lighter on its own, so none runs into its neighbour. Await MeshoptSimplifier.ready before */
export function lightenShape({ shape, coarseness }: { shape: TownShape; coarseness: Coarseness }): LightPart {
  const { position, normal, uv, color } = shape.lists
  const index = shape.index.subarray(0, shape.nearCount)
  const colours = new Uint32Array(color.array.buffer, color.array.byteOffset, color.array.byteLength / 4)
  const groups = new Map<number, number[]>()
  for (let i = 0; i < index.length; i += 3) {
    const colour = colours[index[i]]
    const group = groups.get(colour)
    if (group) group.push(index[i], index[i + 1], index[i + 2])
    else groups.set(colour, [index[i], index[i + 1], index[i + 2]])
  }
  const made = new Corners({ hasFaces: !!normal })
  for (const [colour, corners] of groups) addColour({ made, colour, corners, places: position.array, coarseness })
  return {
    index: Uint32Array.from(made.index),
    lists: {
      position: { ...position, array: roundPlaces(made.positions) },
      ...(normal && { normal: { ...normal, array: Int8Array.from(made.normals) } }),
      ...(uv && { uv: { ...uv, array: roundPlaces(made.uvs) } }),
      color: { ...color, array: new Uint8Array(Uint32Array.from(made.colours).buffer) },
    },
  }
}

function addColour({ made, colour, corners, places, coarseness: { error, slim } }: { made: Corners; colour: number; corners: number[]; places: ArrayLike<number>; coarseness: Coarseness }) {
  const { positions, index } = joinPlaces({ corners, places })
  const scale = MeshoptSimplifier.getScale(positions, 3)
  const [light] = MeshoptSimplifier.simplify(index, positions, 3, 0, error / scale, ['Prune'])
  for (let i = 0; i < light.length; i += 3) addFace({ made, colour, positions, a: light[i] * 3, b: light[i + 1] * 3, c: light[i + 2] * 3, slim })
}

/** One corner for all that lie at the same place */
function joinPlaces({ corners, places }: { corners: number[]; places: ArrayLike<number> }) {
  const known = new Map<string, number>()
  const positions: number[] = []
  const index = Uint32Array.from(corners, (corner) => {
    const [x, y, z] = [places[corner * 3], places[corner * 3 + 1], places[corner * 3 + 2]]
    const key = `${Math.round(x * grid)},${Math.round(y * grid)},${Math.round(z * grid)}`
    const like = known.get(key)
    if (like !== undefined) return like
    const own = positions.length / 3
    known.set(key, own)
    positions.push(x, y, z)
    return own
  })
  return { positions: Float32Array.from(positions), index }
}

/** Lights the face by its own slope, and lays pictures out in metres along the wall, as the builders do */
function addFace({ made, colour, positions: p, a, b, c, slim }: { made: Corners; colour: number; positions: Float32Array; a: number; b: number; c: number; slim: number }) {
  const [ux, uy, uz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]]
  const [vx, vy, vz] = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]
  const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
  const double = Math.hypot(nx, ny, nz)
  const longest = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz))
  if (double / longest < slim) return
  const normal = [nx, ny, nz].map((value) => Math.round((value / double) * 127))
  const level = Math.hypot(nx, nz)
  const isLevel = level < double * 0.3
  for (const at of [a, b, c]) {
    const place = [p[at], p[at + 1], p[at + 2]]
    made.add({ place, normal, uv: isLevel ? [place[0], place[2]] : [(place[0] * nz - place[2] * nx) / level, place[1]], colour })
  }
}

/** Collects corners and uses one again that is alike */
class Corners {
  readonly positions: number[] = []
  readonly normals: number[] = []
  readonly uvs: number[] = []
  readonly colours: number[] = []
  readonly index: number[] = []
  private readonly known = new Map<string, number>()
  private readonly hasFaces: boolean

  constructor({ hasFaces }: { hasFaces: boolean }) {
    this.hasFaces = hasFaces
  }

  add({ place, normal, uv, colour }: { place: number[]; normal: number[]; uv: number[]; colour: number }) {
    const key = `${place.join()},${this.hasFaces ? normal.join() : ''},${colour}`
    const like = this.known.get(key)
    if (like !== undefined) return void this.index.push(like)
    const own = this.positions.length / 3
    this.known.set(key, own)
    this.index.push(own)
    this.positions.push(...place)
    this.colours.push(colour)
    if (!this.hasFaces) return
    this.normals.push(...normal)
    this.uvs.push(...uv)
  }
}
