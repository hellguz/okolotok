import { DataArrayTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, NearestFilter, RedFormat, RenderTarget, RepeatWrapping, RGBAFormat, StorageBufferAttribute, Texture, Vector2 } from 'three/webgpu'
import { storage, uniform } from 'three/tsl'
import { coverLayers, currentLayer, litterMapLayout } from '../litter/litter-map-layout'
import { createPrintMap } from '../prints/create-print-map'
import { shelterReach } from './shelter-size'
import { flowCells, waterCells } from './water-size'

/** Pictures that snow and water need, empty until the first of them falls: heights of the lowest open sky over the area with the ways of cars, tiles of snow and leaves, and the soil map, black until setSoilMap() fills it */
export function createCoverMaps() {
  // of one pixel until shelter-map.ts draws them, as most visits stay dry
  const roofs = new RenderTarget(1, 1, { type: HalfFloatType, format: RedFormat, minFilter: NearestFilter, magFilter: NearestFilter })
  const shelter = new RenderTarget(1, 1, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false })
  // level snow and water, no leaves and maps that say that none lie anywhere: one pixel per layer says that, until shelter-map.ts puts the painted tiles of full size in its place
  const pixels = new Uint8Array(4 * coverLayers).fill(128, 0, 4 * 2).fill(255, 4 * 2, 4 * litterMapLayout.firstLayer).fill(128, 4 * currentLayer)
  const tile = new DataArrayTexture(pixels, 1, 1, coverLayers)
  tile.wrapS = RepeatWrapping
  tile.wrapT = RepeatWrapping
  tile.minFilter = LinearMipmapLinearFilter
  tile.magFilter = LinearFilter
  tile.generateMipmaps = true
  tile.anisotropy = 4
  tile.needsUpdate = true
  // all zero is dry; a list of numbers, because the ground has no texture left to give, and one node for all, because each takes one of the few places for lists
  const water = storage(new StorageBufferAttribute(new Uint32Array(waterCells + flowCells * 2), 1), 'uint').toReadOnly()
  // half: half the width and depth of the mapped area, set by shelter-map.ts
  return { roofs, shelter, tile, water, half: uniform(new Vector2(1, 1)), reach: shelterReach, prints: createPrintMap(), soil: new Texture<HTMLImageElement>(), soilHalf: uniform(new Vector2(1, 1)) }
}
