import type { Wall } from './list-walls'

/** Walls that may touch the square around a place */
export function findNearWalls({ walls, x, z, reach }: { walls: Wall[]; x: number; z: number; reach: number }) {
  return walls.filter(({ from: [a, b], to: [c, d] }) => Math.max(a, c) > x - reach && Math.min(a, c) < x + reach && Math.max(b, d) > z - reach && Math.min(b, d) < z + reach)
}
