import { config } from '../config'
import { siteFiles } from '../storage/site-files'
import { laterPictures } from '../textures/later-pictures'
import { packLaterPictures } from '../textures/pack-later-pictures'
import { packing } from '../textures/packing'
import { readScanPicture, scanKinds, scanName, type TextureLibrary } from './load-textures'

/** Workers that pack at once while a visitor waits for the new size */
const packers = 3

/** Gives every scan of a library the width of config.picture.texturePixels after that has changed, from the files that the browser has kept. A picture that is packed after the opening (textures/pack-later-pictures.ts) goes through that list again with its new size, which swaps it in its texture whether it was packed before or not; one that stays a picture of the browser gets a new one at once. Each lets go of its old size when the new one is there, so no two sizes of all of them are held; between is awaited after each picture of the browser */
export async function resizeTextures({ library: { ofPlace, ...shared }, between }: { library: TextureLibrary; between: () => Promise<void> }) {
  const maps = new Set([...Object.values(shared), ...Object.values(ofPlace)].flatMap((set) => (set ? [set.color, set.normal, set.rough] : [])))
  const [blocks, side] = [await packing, config.picture.texturePixels]
  for (const map of maps) {
    const file = map.name.slice(scanName.length)
    const kind = scanKinds.find((one) => file.endsWith(`-${one}`))
    if (!map.name.startsWith(scanName) || !kind) throw new Error(`${map.name} is not a scan`)
    const response = await siteFiles.load(`textures/${file}.avif`)
    if (!response.ok) throw new Error(`${response.status} for ${file}.avif`)
    const blob = await response.blob()
    // what still waits for this texture with another size
    for (let i = laterPictures.length - 1; i >= 0; i--) if (laterPictures[i].map === map) laterPictures.splice(i, 1)
    if (kind === 'normal' || (kind === 'rough' ? blocks.numbers : blocks.colour)) {
      laterPictures.push({ map, kind, file: blob, side })
      continue
    }
    const image = await readScanPicture({ blob, side })
    // whoever is packing it for the size before must not swap that in
    map.dispose()
    map.image = image
    map.onUpdate = () => image.close()
    map.needsUpdate = true
    await between()
  }
  // the loop may have ended just before the last ones were added
  do await packLaterPictures({ wait: 0, workers: packers })
  while (laterPictures.length > 0)
}
