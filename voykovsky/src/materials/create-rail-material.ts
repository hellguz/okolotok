import { MeshStandardNodeMaterial } from 'three/webgpu'
import { attribute, cameraPosition, luminance, mix, mx_noise_float, positionLocal, positionWorld, smoothstep } from 'three/tsl'

const vertexColour = attribute<'vec3'>('color', 'vec3')

/** Tram rails: light parts are polished by the wheels, dark parts are the dirty groove beside the head */
export function createRailMaterial() {
  const material = new MeshStandardNodeMaterial()
  const polished = smoothstep(0.12, 0.3, luminance(vertexColour))
  const worn = mx_noise_float(positionWorld.xz.mul(2.3)).mul(0.5).add(0.5)
  material.colorNode = vertexColour.mul(worn.mul(0.25).add(0.8))
  material.metalnessNode = polished.mul(0.85)
  material.roughnessNode = mix(0.95, worn.mul(0.15).add(0.24), polished)
  // rails lie a finger above the slabs, which is less than the depth buffer can tell far away
  material.positionNode = mix(positionLocal, cameraPosition, 0.0015)
  // wheels keep the rails free, so no snow gets a shape on them
  material.userData.staysBare = true
  return material
}
