import type { SnowPack } from './snow-pack'

/** Metres of lying snow */
export function findDepth({ layers }: SnowPack) {
  let depth = 0
  for (const { water, density } of layers) depth += water / density
  return depth
}
