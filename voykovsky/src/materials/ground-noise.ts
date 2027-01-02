import type { Node } from 'three/webgpu'
import { float, mx_noise_float } from 'three/tsl'
import { config } from '../config'

/** Noise of the ground at a flat place; config.groundCost.hidesNoise leaves it out, which shows what it costs */
export function groundNoise(at: Node<'vec2'>): Node<'float'> {
  return config.groundCost.hidesNoise ? float(0) : mx_noise_float(at)
}
