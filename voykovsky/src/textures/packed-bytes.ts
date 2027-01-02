/** Bytes of a packed picture with all its smaller sizes down to one pixel, in blocks of 16 bytes for 4 by 4 pixels */
export function packedBytes({ width, height }: { width: number; height: number }) {
  let bytes = 0
  for (let [wide, tall] = [width, height]; ; [wide, tall] = [Math.max(wide >> 1, 1), Math.max(tall >> 1, 1)]) {
    bytes += Math.ceil(wide / 4) * Math.ceil(tall / 4) * 16
    if (wide === 1 && tall === 1) return bytes
  }
}
