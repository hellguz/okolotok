import type { LitterSources } from './find-litter-sources'
import { fluffLayer } from './litter-map-layout'

/** Metres in which fluff thins out to a third beyond a crown and up to which it is followed, and the share that the wind brings everywhere */
const flight = { thins: 13, reach: 60, everywhere: 0.02 }

/** Writes how much fluff the poplars around drop into the last layer of the cover tile, one picture over the whole area */
export function paintFluffMap({ data, size, sources: { halfX, halfZ, poplars } }: { data: Uint8Array; size: number; sources: LitterSources }) {
  const sums = new Float32Array(size * size)
  const [width, depth] = [(halfX * 2) / size, (halfZ * 2) / size]
  for (const { x, z, radius, amount } of poplars) {
    const reach = radius + flight.reach
    const [left, right] = [Math.max(Math.floor((x - reach + halfX) / width), 0), Math.min(Math.ceil((x + reach + halfX) / width), size - 1)]
    const [top, bottom] = [Math.max(Math.floor((z - reach + halfZ) / depth), 0), Math.min(Math.ceil((z + reach + halfZ) / depth), size - 1)]
    for (let row = top; row <= bottom; row++) for (let column = left; column <= right; column++) {
      const away = Math.hypot((column + 0.5) * width - halfX - x, (row + 0.5) * depth - halfZ - z)
      if (away < reach) sums[row * size + column] += amount * Math.exp(-Math.max(away - radius, 0) / flight.thins) * (1 - away / reach)
    }
  }
  const start = fluffLayer * size * size * 4
  for (const [i, sum] of sums.entries()) data[start + i * 4] = (1 - (1 - flight.everywhere) * Math.exp(-sum)) * 255
}
