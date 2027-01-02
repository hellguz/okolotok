import { coverLayers } from '../litter/litter-map-layout'
import { splitLevels } from '../textures/join-levels'
import { packedBytes } from '../textures/packed-bytes'
import type { PixelLevel } from '../textures/pixel-level'
import { coverParts, type CoverPart } from './cover-parts'
import { tileSize } from './tile-size'

/** All sizes of the cover tile from its packed parts, each size with all layers one after the other */
export function joinCoverLayers(painted: { part: CoverPart; pixels: Uint8Array<ArrayBuffer> }[]): PixelLevel[] {
  const layerBytes = packedBytes({ width: tileSize, height: tileSize })
  const joined: PixelLevel[] = []
  for (const { part, pixels } of painted) {
    const [first, end] = coverParts[part]
    for (let layer = first; layer < end; layer++) {
      const own = pixels.subarray((layer - first) * layerBytes, (layer - first + 1) * layerBytes)
      splitLevels({ data: own, width: tileSize, height: tileSize }).forEach(({ data, width, height }, i) => {
        joined[i] ??= { data: new Uint8Array(data.length * coverLayers), width, height }
        joined[i].data.set(data, layer * data.length)
      })
    }
  }
  return joined
}
