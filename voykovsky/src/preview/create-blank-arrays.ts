import { DataArrayTexture, DataTexture } from 'three/webgpu'
import { groundFiles, type GroundArrays } from '../materials/load-ground-arrays'

/** Grey stand-ins for the scans and maps of the ground, for things that are shown without it */
export function createBlankArrays(): { arrays: GroundArrays; mask: DataTexture } {
  const depth = groundFiles.length
  const [colour, relief] = [0, 1].map(() => new DataArrayTexture(new Uint8Array(4 * depth).fill(128), 1, 1, depth))
  const mask = new DataTexture(new Uint8Array(4), 1, 1)
  for (const map of [colour, relief, mask]) map.needsUpdate = true
  return { arrays: { colour, relief, peaks: [] }, mask }
}
