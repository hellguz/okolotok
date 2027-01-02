import type { Vector3 } from 'three/webgpu'

/** Value from 0 to 1 that belongs to a place, so that dirt takes nothing from the random numbers that decide on windows */
export function spotSeed({ x, y, z }: Vector3) {
  const value = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453
  return value - Math.floor(value)
}
