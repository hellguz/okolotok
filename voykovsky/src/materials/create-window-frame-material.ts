import { MeshStandardNodeMaterial } from 'three/webgpu'
import { attribute, float, luminance, mix, mx_noise_float, positionWorld, smoothstep } from 'three/tsl'

/** Painted wood and plastic of window frames in the vertex colour; dark wood is worn, white plastic is only a little dusty */
export function createWindowFrameMaterial() {
  const material = new MeshStandardNodeMaterial()
  const colour = attribute<'vec3'>('color', 'vec3')
  const isWood = smoothstep(0.4, 0.2, luminance(colour))
  const wear = mx_noise_float(positionWorld.mul(9)).mul(mix(float(0.05), float(0.3), isWood)).add(1)
  material.colorNode = colour.mul(wear)
  material.roughnessNode = mix(float(0.38), float(0.7), isWood)
  return material
}
