import type { Node, Texture } from 'three/webgpu'
import { texture, vec2 } from 'three/tsl'

/** Colour of the palette for a tone from 0 to 1 */
export function pickColour({ palette, tone }: { palette: Texture; tone: Node<'float'> }) {
  return texture(palette).sample(vec2(tone.clamp().mul(255 / 256).add(0.5 / 256), 0.5)).rgb
}
