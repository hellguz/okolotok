import { RepeatWrapping, SRGBColorSpace, Texture, type WebGPURenderer } from 'three/webgpu'
import { textureNames, type TextureLibrary, type TextureSet } from '../materials/load-textures'
import { listPlaceTextures } from '../materials/place-surfaces'

/** Enough for a small picture; the scans have twice as many */
const pixels = 1024

/** Scans that are only fetched once a drawn material asks for them; until then they are blank */
export class LazyTextures {
  readonly sets: TextureLibrary
  private readonly waiting = new Map<Texture, string>()

  constructor() {
    const [plaster, tile, stone, panel, brick, mosaic, plinth, roof, roofMetal, metal, curb, bark, barkLinden, barkMaple, barkBirch, barkSpruce] = textureNames.map((name) => this.createSet(name))
    const ofPlace = Object.fromEntries(listPlaceTextures().map(({ name, file }) => [name, this.createSet(file)]))
    this.sets = { ofPlace, plaster, tile, stone, panel, brick, mosaic, plinth, roof, 'roof-metal': roofMetal, metal, curb, bark, 'bark-linden': barkLinden, 'bark-maple': barkMaple, 'bark-birch': barkBirch, 'bark-spruce': barkSpruce }
  }

  /** Fetches what the last picture lacked; false when it lacked nothing */
  async fill(renderer: WebGPURenderer) {
    // three notes there what it has met, also textures without a picture
    const known: unknown = Reflect.get(renderer.backend, 'data')
    if (!(known instanceof WeakMap)) throw new Error('This version of three keeps its textures elsewhere')
    const missing = [...this.waiting].filter(([map]) => known.has(map))
    await Promise.all(missing.map(([map, file]) => load({ map, file })))
    for (const [map] of missing) this.waiting.delete(map)
    return missing.length > 0
  }

  private createSet(name: string): TextureSet {
    const [color, normal, rough] = ['color', 'normal', 'rough'].map((map) => this.createMap(`${name}-${map}`))
    color.colorSpace = SRGBColorSpace
    return { color, normal, rough }
  }

  private createMap(file: string) {
    const map = new Texture()
    map.flipY = false
    map.wrapS = RepeatWrapping
    map.wrapT = RepeatWrapping
    map.anisotropy = 8
    this.waiting.set(map, file)
    return map
  }
}

async function load({ map, file }: { map: Texture; file: string }) {
  const response = await fetch(`./textures/${file}.avif`)
  if (!response.ok) throw new Error(`${response.status} for ${file}.avif`)
  const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', imageOrientation: 'flipY', resizeWidth: pixels, resizeQuality: 'medium' })
  map.image = image
  map.onUpdate = () => image.close()
  map.needsUpdate = true
}
