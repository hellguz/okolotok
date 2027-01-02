import type { Node } from 'three/webgpu'
import { float, luminance, mix } from 'three/tsl'

/** Darkest and lightest tone that pictures of the district really have */
const [black, white] = [0.04, 0.9]
/** Below 1 this spreads dark tones: most of a night picture lies below a fifth of white, which would be one colour of a palette */
const curve = { day: 0.82, night: 0.48 }

/** Tone of a picture colour from 0 to 1, spread over the whole range by day and by night */
export function findTone({ colour, night }: { colour: Node<'vec3'>; night: Node<'float'> }) {
  return luminance(colour).sub(black).div(white - black).clamp().pow(mix(float(curve.day), curve.night, night))
}
