import { DoubleSide, MeshStandardNodeMaterial } from 'three/webgpu'
import { attribute } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { fadeIntoSky } from './fade-into-sky'
import { whitenRoof } from './whiten-roof'

/** Plain vertex colour for the simple blocks beyond the mapped area */
export function createBackdropMaterial(environment: Environment) {
  const material = new MeshStandardNodeMaterial({ roughness: 0.95, side: DoubleSide, transparent: true })
  material.colorNode = whitenRoof({ colour: attribute<'vec3'>('color', 'vec3'), environment })
  material.opacityNode = fadeIntoSky()
  return material
}
