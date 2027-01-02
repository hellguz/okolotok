import type { Node } from 'three/webgpu'
import { mix } from 'three/tsl'

/** Middle of the palette, and how far the sky moves towards it */
const [middle, most] = [0.45, 0.4]

/** Tone of far things moved towards the middle, so that a pattern has colours above and below; a bright evening sky would be all cream */
export function leaveRoom({ tone, share }: { tone: Node<'float'>; share: Node<'float'> }) {
  return mix(tone, middle, share.mul(most))
}
