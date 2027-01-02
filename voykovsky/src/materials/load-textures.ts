import { RedFormat, RepeatWrapping, SRGBColorSpace, Texture } from 'three/webgpu'
import { config } from '../config'
import { siteFiles } from '../storage/site-files'
import { laterPictures } from '../textures/later-pictures'
import { listPlaceTextures, type PlaceTextures } from './place-surfaces'

export interface TextureSet { color: Texture; normal: Texture; rough: Texture }

export const textureNames = ['plaster', 'tile', 'stone', 'panel', 'brick', 'mosaic', 'plinth', 'roof', 'roof-metal', 'metal', 'curb', 'bark', 'bark-linden', 'bark-maple', 'bark-birch', 'bark-spruce'] as const

export type TextureName = typeof textureNames[number]

/** The pictures that each scan has, and what stands before the name of its file in the name of each */
export const scanKinds = ['color', 'normal', 'rough'] as const
export const scanName = 'scan '

/** ofPlace holds those that only this place has */
export type TextureLibrary = Record<TextureName, TextureSet> & { ofPlace: PlaceTextures }

/** Load every scanned texture set (CC0) shared by the materials; the ground has its own loader */
export async function loadTextures(): Promise<TextureLibrary> {
  const placeLoading = loadPlaceSets()
  const [plaster, tile, stone, panel, brick, mosaic, plinth, roof, roofMetal, metal, curb, bark, barkLinden, barkMaple, barkBirch, barkSpruce] = await Promise.all(textureNames.map(loadSet))
  return { ofPlace: await placeLoading, plaster, tile, stone, panel, brick, mosaic, plinth, roof, 'roof-metal': roofMetal, metal, curb, bark, 'bark-linden': barkLinden, 'bark-maple': barkMaple, 'bark-birch': barkBirch, 'bark-spruce': barkSpruce }
}

async function loadPlaceSets(): Promise<PlaceTextures> {
  const listed = listPlaceTextures()
  // surfaces that only differ in their look share one scan
  const loading = new Map([...new Set(listed.map(({ file }) => file))].map((file) => [file, loadSet(file)]))
  const loaded = await Promise.all(listed.map(async ({ name, file }): Promise<PlaceTextures> => ({ [name]: await loading.get(file) })))
  return Object.assign({}, ...loaded)
}

/** The picture of a scan as the browser unpacks it, side pixels across; also for another size later, see resize-textures.ts */
export function readScanPicture({ blob, side }: { blob: Blob; side: number }) {
  return createImageBitmap(blob, { colorSpaceConversion: 'none', imageOrientation: 'flipY', resizeWidth: side, resizeQuality: 'high' })
}

async function loadSet(name: string): Promise<TextureSet> {
  const [color, normal, rough] = await Promise.all(scanKinds.map((kind) => loadMap({ name, kind })))
  color.colorSpace = SRGBColorSpace
  // the scan of the roughness is grey, so one number per pixel holds all of it: read it in red
  rough.format = RedFormat
  return { color, normal, rough }
}

/** Unpacked beside the page, which an image element only does when the graphics chip asks for it, and shrunk to what the device can afford. Once the place has opened, the picture is packed smaller from the same file (textures/pack-later-pictures.ts) */
async function loadMap({ name, kind }: { name: string; kind: (typeof scanKinds)[number] }) {
  const file = `${name}-${kind}`
  const response = await siteFiles.load(`textures/${file}.avif`)
  if (!response.ok) throw new Error(`${response.status} for ${file}.avif`)
  const [blob, side] = [await response.blob(), config.picture.texturePixels]
  const image = await readScanPicture({ blob, side })
  const map = new Texture(image)
  laterPictures.push({ map, kind, file: blob, side })
  map.name = `${scanName}${file}`
  map.flipY = false
  map.wrapS = RepeatWrapping
  map.wrapT = RepeatWrapping
  map.anisotropy = 8
  // the graphics chip has its own copy by then
  map.onUpdate = () => image.close()
  map.needsUpdate = true
  return map
}
