import { MeshStandardNodeMaterial } from 'three/webgpu'
import { attribute } from 'three/tsl'
import type { Environment } from '../environment/environment'

/** Radiance of the glass, in the compressed units of the night */
const lampLight = 0.9

/** Frosted glass of a lamp above a door: pale by day, in the colour of its light at night */
export function createEntranceLampMaterial({ environment }: { environment: Environment }) {
  const colour = attribute<'vec3'>('color', 'vec3')
  const material = new MeshStandardNodeMaterial({ roughness: 0.5 })
  material.colorNode = colour.mul(0.7)
  material.emissiveNode = colour.mul(environment.uniforms.lamps).mul(lampLight)
  return material
}
