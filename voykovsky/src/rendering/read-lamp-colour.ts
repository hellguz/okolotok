import { Color, type StorageBufferAttribute } from 'three/webgpu'

/** Colour of a street lamp with 1 in its strongest channel, and its light next to one road lamp */
export function readLampColour({ buffer: { array }, index }: { buffer: StorageBufferAttribute; index: number }) {
  const [red, green, blue] = array.subarray(index * 8 + 4)
  const power = Math.max(red, green, blue)
  return { colour: new Color(red / power, green / power, blue / power), power }
}
