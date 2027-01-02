import parts from 'place-parts'
import type { Area, Building, Point2 } from '../world/area'
import { facadeStyles } from '../world/facade-styles'
import { along, findArea, shift, type Line } from './lines'

/** Outline of something upright and the box around it */
export interface Block { points: Point2[]; top: number; west: number; east: number; north: number; south: number }

/** Depth of open loggias, with some spare */
const recessDepth = 2.2
/** The ground floor of the front of a cinema stands back */
const cinemaDepth = 3
const { tramPavilion, cinema } = parts.houses ?? {}

/** The houses as solid blocks, without the places where one may look into them: ways through, open loggias and the front of the cinema */
export class Town {
  readonly solids: Block[]
  private readonly holes: Block[]

  constructor({ solids, holes }: { solids: Block[]; holes: Block[] }) {
    this.solids = solids
    this.holes = holes
  }

  /** True inside a house; top asks only for houses that are at least that tall */
  isBuilt({ x, z, top }: { x: number; z: number; top: number }) {
    return this.solids.some((solid) => solid.top >= top && isInside({ block: solid, x, z })) && !this.holes.some((hole) => isInside({ block: hole, x, z }))
  }

  /** Only what reaches into a box, for many questions about one place */
  cut(box: Pick<Block, 'west' | 'east' | 'north' | 'south'>) {
    const touches = ({ west, east, north, south }: Block) => west < box.east && east > box.west && north < box.south && south > box.north
    return new Town({ solids: this.solids.filter(touches), holes: this.holes.filter(touches) })
  }
}

/** Reads the blocks from the data of the area */
export function createTown(area: Area) {
  const solids = area.buildings.flatMap((building, index) => (area.street.replaced.includes(index) || building.id === tramPavilion ? [] : findSolids(building)))
  return new Town({ solids, holes: [...findWays(area), ...area.buildings.flatMap(findRecesses)].map((points) => toBlock({ points, top: Infinity })) })
}

function findSolids({ rings, groundTop, height, style, design }: Building): Block[] {
  const plinth = design.proportions?.plinth ?? facadeStyles[style].plinth
  const top = Math.max(groundTop + height, groundTop + plinth + 2.2)
  return rings.map(({ points }) => toBlock({ points, top }))
}

function toBlock({ points, top }: { points: Point2[]; top: number }): Block {
  const [xs, zs] = [points.map(([x]) => x), points.map(([, z]) => z)]
  return { points, top, west: Math.min(...xs), east: Math.max(...xs), north: Math.min(...zs), south: Math.max(...zs) }
}

function findWays({ passages, buildings }: Area) {
  return passages.map(({ building, ends }) => {
    const corners = ends.flatMap(({ ring, edge, at }) => {
      const line = edgeOf({ building: buildings[building], ring, edge })
      return [along({ ...line, metres: at[0] - 0.3 }), along({ ...line, metres: at[1] + 0.3 })]
    })
    return sortAround(corners)
  })
}

function findRecesses(building: Building) {
  return building.rings.flatMap(({ side, points }, ring) =>
    points.flatMap((_, edge) => {
      const isFront = building.id === cinema?.id && edge === cinema.frontEdge
      if (!isFront && !building.sides[side?.[edge] ?? -1]?.loggia) return []
      const line = edgeOf({ building, ring, edge })
      const back = shift({ ...line, by: (isFront ? cinemaDepth : recessDepth) * Math.sign(findArea(points)) })
      return [[line.from, line.to, back.to, back.from]]
    }),
  )
}

function edgeOf({ building, ring, edge }: { building: Building; ring: number; edge: number }): Line {
  const { points } = building.rings[ring]
  return { from: points[edge], to: points[(edge + 1) % points.length] }
}

/** The ends of a way through do not say which corners belong together */
function sortAround(points: Point2[]) {
  const [x, z] = [0, 1].map((axis) => points.reduce((sum, point) => sum + point[axis], 0) / points.length)
  return points.toSorted((a, b) => Math.atan2(a[1] - z, a[0] - x) - Math.atan2(b[1] - z, b[0] - x))
}

function isInside({ block: { points, west, east, north, south }, x, z }: { block: Block; x: number; z: number }) {
  if (x < west || x > east || z < north || z > south) return false
  let isIn = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, az] = points[i]
    const [bx, bz] = points[j]
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) isIn = !isIn
  }
  return isIn
}
