import { Color, type Node } from 'three/webgpu'
import { mix, vec3 } from 'three/tsl'

/** Screen colour of a key, where at counts its colours from 0 and runs smoothly between them */
export function pickFromKey({ key, at }: { key: string[]; at: Node<'float'> }): Node<'vec3'> {
  const [first, ...others] = key.map(toScreenColour)
  return others.reduce<Node<'vec3'>>((before, colour, i) => mix(before, colour, at.sub(i).clamp()), first)
}

function toScreenColour(hex: string) {
  const { r, g, b } = new Color(hex).convertLinearToSRGB()
  return vec3(r, g, b)
}
