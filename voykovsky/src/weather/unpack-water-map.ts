import { flowCells, waterCells, waterMap } from './water-size'

/** All three pictures of the water as one list of numbers with four bytes each: puddle, flood, stream and whether the cell lies behind a kerb; then flow along x and z and dirt; then the course: seconds to the drain, metres across the flow, and in 6, 6 and 4 bits the way to the nearest wheel along x and z and how far waves may be shown */
export async function unpackWaterMap({ ground, flow, course }: { ground: ArrayBuffer; flow: ArrayBuffer; course: ArrayBuffer }) {
  const { columns, rows } = waterMap
  const [fine, coarse, twin] = await Promise.all([readPixels({ file: ground, width: columns, height: rows }), readPixels({ file: flow, width: columns / 2, height: rows / 2 }), readPixels({ file: course, width: columns, height: rows / 2 })])
  const pixels = new Uint8Array((waterCells + flowCells * 2) * 4)
  pixels.set(fine)
  pixels.set(coarse, waterCells * 4)
  // the course lies left and the wheels right in one picture, because browsers may spoil a fourth channel
  const across = columns / 2
  for (let i = 0; i < flowCells; i++) {
    const from = (i + Math.floor(i / across) * across) * 4
    const to = (waterCells + flowCells + i) * 4
    const [wheelX, wheelZ] = [0, 1].map((k) => Math.round(twin[from + across * 4 + k] / 255 * 63))
    const trust = Math.round(twin[from + 2] / 17)
    pixels.set([twin[from], twin[from + 1], wheelX | (wheelZ & 3) << 6, wheelZ >> 2 | trust << 4], to)
  }
  // the third byte holds both the stream and, in its highest bit, the strip behind the kerb
  for (let i = 2; i < waterCells * 4; i += 4) {
    const both = pixels[i]
    pixels[i] = (both & 127) * 2
    pixels[i + 1] = both > 127 ? 255 : 0
  }
  return [{ pixels }]
}

async function readPixels({ file, width, height }: { file: ArrayBuffer; width: number; height: number }) {
  const picture = await createImageBitmap(new Blob([file]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  if (picture.width !== width || picture.height !== height) throw new Error('A water map has another size than water-size.ts')
  const context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('No canvas for the water maps')
  context.drawImage(picture, 0, 0)
  return context.getImageData(0, 0, width, height).data
}
