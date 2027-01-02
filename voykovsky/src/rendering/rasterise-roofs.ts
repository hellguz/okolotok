import type { Area, Point2 } from '../world/area'
import { isInside } from '../world/is-inside'

/** Building height above the middle of every cell, 0 in the open */
export function rasteriseRoofs({ area, cell, columns, rows }: { area: Area; cell: number; columns: number; rows: number }) {
  const roofs = new Float32Array(columns * rows)
  for (const { rings, height } of area.buildings) {
    const points = rings.flatMap((ring) => ring.points)
    const [c0, c1] = cellRange({ values: points.map(([x]) => (x + area.halfX) / cell), size: columns })
    const [r0, r1] = cellRange({ values: points.map(([, z]) => (z + area.halfZ) / cell), size: rows })
    for (let row = r0; row <= r1; row++) {
      for (let column = c0; column <= c1; column++) {
        const spot: Point2 = [(column + 0.5) * cell - area.halfX, (row + 0.5) * cell - area.halfZ]
        const crossings = rings.filter((ring) => isInside(spot, ring.points)).length
        if (crossings % 2 === 1) roofs[row * columns + column] = height
      }
    }
  }
  return roofs
}

function cellRange({ values, size }: { values: number[]; size: number }) {
  return [Math.max(Math.floor(Math.min(...values)), 0), Math.min(Math.ceil(Math.max(...values)), size - 1)]
}
