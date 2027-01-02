import type { WalkNetworkFile } from './walk-network-file'
import { WalkField } from './walk-field'
import { WalkNetwork } from './walk-network'

/** The ways of people and the room around them, from the files of scripts/bake-walks.py; paths are addresses, as siteFiles.loadAddress gives them */
export async function loadWalkData({ network, field }: { network: string; field: string }) {
  const [file, pixels] = await Promise.all([readNetwork(network), readPixels(field)])
  return { network: new WalkNetwork(file), field: new WalkField({ pixels, stride: 4 }) }
}

async function readNetwork(url: string): Promise<WalkNetworkFile> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url} is missing, run scripts/bake-walks.py`)
  return response.json()
}

/** Without colour management, because the picture holds numbers */
async function readPixels(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url} is missing, run scripts/bake-walks.py`)
  const picture = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const context = new OffscreenCanvas(picture.width, picture.height).getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('No canvas for the field of free room')
  context.drawImage(picture, 0, 0)
  return context.getImageData(0, 0, picture.width, picture.height).data
}
