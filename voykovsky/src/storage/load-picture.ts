import { TextureLoader } from 'three/webgpu'
import { siteFiles } from './site-files'

/** A texture from a picture of the site; path is relative to the page; file is for who has it already */
export async function loadPicture(path: string, file = siteFiles.loadBlob(path)) {
  const address = URL.createObjectURL(await file)
  const picture = await new TextureLoader().loadAsync(address)
  URL.revokeObjectURL(address)
  picture.name = path
  return picture
}
