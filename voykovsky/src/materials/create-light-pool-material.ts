import { MeshBasicNodeMaterial } from 'three/webgpu'
import { attribute, smoothstep, uv } from 'three/tsl'
import { addsLight } from '../rendering/adds-light'
import type { Environment } from '../environment/environment'

/** Radiance next to the lamp, in the compressed units of the night */
const strength = 0.11

/** Light of a small lamp on the surface under it, laid over it without a real light source; uv is 0, 0 at the brightest place and has length 1 where the light ends, the vertex colour is lamp times surface */
export function createLightPoolMaterial({ environment }: { environment: Environment }) {
  const material = new MeshBasicNodeMaterial({ transparent: true, ...addsLight, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  const away = uv().length()
  const light = smoothstep(1, 0, away).pow(2).div(away.mul(away).mul(3).add(1))
  material.colorNode = attribute<'vec3'>('color', 'vec3').mul(light).mul(environment.uniforms.lamps).mul(strength)
  return material
}
