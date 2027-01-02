import { CompressedTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RGFormat, SRGBColorSpace, type CompressedPixelFormat, type PixelFormat } from 'three/webgpu'
import { colourFormats, numberFormats } from '../textures/block-formats'
import { splitLevels } from '../textures/join-levels'
import type { PixelLevel } from '../textures/pixel-level'
import { releasePixels } from '../textures/release-pixels'
import type { paintVehicle } from './paint-vehicle'

export type VehiclePixels = ReturnType<typeof paintVehicle>

/** Textures from the painted pixels of one vehicle: colour with the mask of paint and glass, finish with roughness and metalness, and the slope of the relief. Packed ones bring their smaller sizes along, of the others the graphics chip makes them. The page keeps no copy once the chip has them */
export function createVehicleMaps({ colour, finish, slope, width, height, blocks }: VehiclePixels) {
  const pairs = blocks.numbers && numberFormats.two[blocks.numbers]
  const maps = {
    colour: blocks.colour ? createPacked({ data: colour, width, height, format: colourFormats[blocks.colour] }) : createPlain({ data: colour, width, height, format: RGBAFormat }),
    finish: pairs ? createPacked({ data: finish, width, height, format: pairs }) : createPlain({ data: finish, width, height, format: RGFormat }),
    slope: pairs ? createPacked({ data: slope, width, height, format: pairs }) : createPlain({ data: slope, width, height, format: RGFormat }),
  }
  maps.colour.colorSpace = SRGBColorSpace
  maps.colour.name = 'car colour'
  maps.finish.name = 'car finish'
  maps.slope.name = 'car slope'
  return maps
}

function createPacked({ data, width, height, format }: PixelLevel & { format: CompressedPixelFormat }) {
  const texture = new CompressedTexture(splitLevels({ data, width, height }), width, height, format)
  return finishTexture(texture)
}

function createPlain({ data, width, height, format }: PixelLevel & { format: PixelFormat }) {
  const texture = new DataTexture(data, width, height, format)
  texture.generateMipmaps = true
  return finishTexture(texture)
}

function finishTexture<Kind extends DataTexture | CompressedTexture>(texture: Kind) {
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.anisotropy = 8
  texture.needsUpdate = true
  releasePixels(texture)
  return texture
}
