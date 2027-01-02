import type { Node } from 'three/webgpu'
import { mx_noise_float, vec2 } from 'three/tsl'
import { config } from '../config'
import { readNoise } from './read-noise'

/** Noise at a flat place, whose third number is a whole layer; layers share one picture and start at places far from each other */
export function noiseAt(at: Node<'vec3'>): Node<'float'> {
  return config.walls.readsNoise ? readNoise(at.xy.add(at.zz.mul(vec2(5.37, 9.71)))) : mx_noise_float(at)
}
