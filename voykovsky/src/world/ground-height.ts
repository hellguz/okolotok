import { MathUtils } from 'three/webgpu'
import type { Area, Rise } from './area'

const easeWidth = 320

/** Bilinear terrain height at a world position with the banks of the bridges; outside the mapped area it eases to the mean level */
export function groundHeight({ area, x, z }: { area: Area; x: number; z: number }) {
  const { step, columns, rows, heights } = area.terrain
  const column = Math.min(Math.max((x + area.halfX) / step, 0), columns - 1.001)
  const row = Math.min(Math.max((z + area.halfZ) / step, 0), rows - 1.001)
  const c = Math.floor(column)
  const r = Math.floor(row)
  const u = column - c
  const v = row - r
  const i = r * columns + c
  const height = (heights[i] * (1 - u) + heights[i + 1] * u) * (1 - v) + (heights[i + columns] * (1 - u) + heights[i + columns + 1] * u) * v
  const beyond = Math.max(Math.abs(x) - area.halfX, Math.abs(z) - area.halfZ)
  return (beyond <= 0 ? height : MathUtils.lerp(height, area.terrain.mean, MathUtils.smoothstep(beyond, 0, easeWidth))) + risenBy({ rise: area.street.rise, x, z }) + fineHeight({ area, x, z })
}

function fineHeight({ area, x, z }: { area: Area; x: number; z: number }) {
  let height = 0
  for (const rise of area.terrain.fine ?? []) height += risenBy({ rise, x, z })
  return height
}

function risenBy({ rise, x, z }: { rise: Rise; x: number; z: number }) {
  const column = (x - rise.x) / rise.step
  const row = (z - rise.z) / rise.step
  if (column < 0 || row < 0 || column >= rise.columns - 1 || row >= rise.rows - 1) return 0
  const [c, r] = [Math.floor(column), Math.floor(row)]
  const [u, v] = [column - c, row - r]
  const i = r * rise.columns + c
  const { heights, columns } = rise
  return (heights[i] * (1 - u) + heights[i + 1] * u) * (1 - v) + (heights[i + columns] * (1 - u) + heights[i + columns + 1] * u) * v
}
