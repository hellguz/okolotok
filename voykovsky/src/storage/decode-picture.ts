/** A picture as the browser has unpacked it, in the order of its own decoder */
export interface DecodedPicture { stored: Uint8Array; planes: PlaneLayout[]; format: string | null; matrix: string | null; fullRange: boolean | null; width: number; height: number }

/** Unpacks a picture without a canvas and without asking the browser for another order of the pixels: both wait for the graphics process, which is busy for seconds while it starts the chip. Fails where the browser has no such decoder */
export async function decodePicture({ file, type }: { file: ArrayBuffer; type: string }): Promise<DecodedPicture> {
  const decoder = new ImageDecoder({ data: file, type, colorSpaceConversion: 'none' })
  const { image } = await decoder.decode()
  const { format, codedWidth: width, codedHeight: height, colorSpace: { matrix, fullRange } } = image
  const stored = new Uint8Array(image.allocationSize())
  const planes = await image.copyTo(stored)
  image.close()
  decoder.close()
  return { stored, planes, format, matrix, fullRange, width, height }
}
