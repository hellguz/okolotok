import { R11_EAC_Format, RED_GREEN_RGTC2_Format, RED_RGTC1_Format, RG11_EAC_Format, RGBA_ASTC_4x4_Format, RGBA_BPTC_Format, type CompressedPixelFormat } from 'three/webgpu'

/** What three.js calls the blocks of each family; the colour space of a texture picks the sRGB kind of those for colours */
export const colourFormats: Record<'bc' | 'astc', CompressedPixelFormat> = { bc: RGBA_BPTC_Format, astc: RGBA_ASTC_4x4_Format }

/** The same for blocks with one number per pixel, and with two */
export const numberFormats: Record<'one' | 'two', Record<'bc' | 'eac', CompressedPixelFormat>> = {
  one: { bc: RED_RGTC1_Format, eac: R11_EAC_Format },
  two: { bc: RED_GREEN_RGTC2_Format, eac: RG11_EAC_Format },
}
