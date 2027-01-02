/** Steps from 0 to 1 in ten bits */
const steps = 1023
/** The two bits that are left stand for an opacity of 1 */
const opaque = 3 * 2 ** 30
/** How the graphics chip reads the four bytes of a colour, see rendering/read-packed-lists.ts */
export const colourFormat = 'unorm10-10-10-2'

/** Colours as three numbers of ten bits in four bytes per corner, a third of the memory of plain ones: the graphics chip reads them as 0 to 1, off by less than one step of a screen, and by up to a step and a half in what is nearly black. Nothing where the slot holds other numbers than shares of light, such as the sizes of window panes */
export function packColours(values: Float32Array) {
  const count = values.length / 3
  const packed = new Uint32Array(count)
  for (let i = 0; i < count; i++) {
    const red = values[i * 3]
    const green = values[i * 3 + 1]
    const blue = values[i * 3 + 2]
    if (!(red >= 0 && red <= 1 && green >= 0 && green <= 1 && blue >= 0 && blue <= 1)) return undefined
    packed[i] = opaque + (Math.floor(blue * steps + 0.5) * 1024 + Math.floor(green * steps + 0.5)) * 1024 + Math.floor(red * steps + 0.5)
  }
  return new Uint8Array(packed.buffer)
}
