import { ColorManagement, DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RedFormat, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three/webgpu'
import { ScanUnpacker } from '../background/scan-unpacker'
import { config } from '../config'
import { siteFiles } from '../storage/site-files'
import { releasePixels } from '../textures/release-pixels'
import { fillGroundNoise } from './fill-ground-noise'
import { asphaltScan, hasWearMap, moreScans, paversScan, pavingScan, type GroundScan } from './ground-scans'

/** peaks is empty while colour holds colours. Otherwise it holds only their brightness in red, each layer as a share of its peak, and after the scans one layer of noise at noiseLayer, see fillGroundNoise */
export interface GroundArrays { colour: DataArrayTexture; relief: DataArrayTexture; peaks: number[]; noiseLayer?: number }

export type GroundLayer = 'asphalt' | 'paving' | 'pavers' | 'grass' | 'soil' | 'asphalt-sound' | 'asphalt-large'

/** Where the third and fourth paving of a place begin in the arrays */
export const moreLayersStart = 5

/** Position in the arrays, file, real size in metres and mean brightness of the scan; asphalt-large has colour only, so it stays last */
export const groundLayers: Record<GroundLayer, GroundScan & { index: number }> = {
  asphalt: { index: 0, ...asphaltScan },
  paving: { index: 1, ...pavingScan },
  pavers: { index: 2, ...paversScan },
  grass: { index: 3, file: 'grass', size: [1.4, 1.4], mean: 0.145 },
  soil: { index: 4, file: 'soil', size: [2, 2], mean: 0.092 },
  // even asphalt beside the broken one, only where the place maps both
  'asphalt-sound': { index: moreLayersStart + moreScans.length, file: 'asphalt', size: [2.5, 2.5], mean: 0.193 },
  'asphalt-large': { index: moreLayersStart + moreScans.length + (hasWearMap ? 1 : 0), file: 'asphalt-large', size: [30, 30], mean: 0.13 },
}

/** Files of all layers in the order of the arrays */
export const groundFiles = [...Object.values(hasWearMap ? groundLayers : withoutSound()), ...moreScans.map((scan, index) => ({ ...scan, index: moreLayersStart + index }))].sort((a, b) => a.index - b.index).map(({ file }) => file)

/** Join the ground scans into two array textures: colour, and relief with normal x, normal y, roughness and height. With groundCost.storesTone the first holds one number per pixel instead of four, because only the brightness of a scan is ever used */
export async function loadGroundArrays(): Promise<GroundArrays> {
  const side = config.picture.groundPixels
  const names = groundFiles
  const { storesTone } = config.groundCost
  const colour = createArray({ side, depth: names.length + (storesTone ? 1 : 0), channels: storesTone ? 1 : 4 })
  const relief = createArray({ side, depth: names.length - 1, channels: 4 })
  const peaks: number[] = storesTone ? names.map(() => 1) : []
  if (storesTone) colour.texture.format = RedFormat
  else colour.texture.colorSpace = SRGBColorSpace
  colour.texture.name = 'ground colour'
  relief.texture.name = 'ground relief'
  const luminance = storesTone ? ColorManagement.getLuminanceCoefficients(new Vector3()).toArray() : undefined
  const unpacker = new ScanUnpacker()
  await Promise.all(names.map(async (name, index) => {
    const maps = await Promise.all((name === 'asphalt-large' ? ['color'] : ['color', 'normal', 'rough', 'height']).map((map) => loadScan(`${name}-${map}`)))
    const { colours, relief: pixels, peak } = await unpacker.run({ maps, side, luminance })
    colour.data.set(colours, index * colours.length)
    if (pixels) relief.data.set(pixels, index * pixels.length)
    if (peak !== undefined) peaks[index] = peak
  }))
  unpacker.finish()
  if (!storesTone) return { colour: colour.texture, relief: relief.texture, peaks }
  fillGroundNoise({ layer: colour.data.subarray(names.length * side * side), side })
  return { colour: colour.texture, relief: relief.texture, peaks, noiseLayer: names.length }
}

function withoutSound() {
  const { 'asphalt-sound': _, ...others } = groundLayers
  return others
}

function createArray({ side, depth, channels }: { side: number; depth: number; channels: number }) {
  const data = new Uint8Array(side * side * channels * depth)
  const texture = new DataArrayTexture(data, side, side, depth)
  texture.colorSpace = NoColorSpace
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = config.groundCost.anisotropy
  texture.needsUpdate = true
  releasePixels(texture)
  return { data, texture }
}

async function loadScan(file: string) {
  const response = await siteFiles.load(`textures/${file}.avif`)
  if (!response.ok) throw new Error(`${response.status} for ${file}.avif`)
  return response.arrayBuffer()
}
