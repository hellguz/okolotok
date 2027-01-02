import { MeshStandardNodeMaterial } from 'three/webgpu'
import { attribute, cameraViewMatrix, vec3 } from 'three/tsl'
import { layBricks } from './lay-bricks'
import type { GroundArrays } from './load-ground-arrays'
import { sampleGroundLayer } from './sample-ground-layer'

/** Share of the snow that boots carry away or tread down */
const trodden = 0.8

/** Small concrete stones of a platform, tinted by the vertex colour; turn is the direction of the platform in radians */
export function createPlatformPavingMaterial({ arrays, turn }: { arrays: GroundArrays; turn: number }) {
  const material = new MeshStandardNodeMaterial()
  material.userData.trodden = trodden
  const scan = sampleGroundLayer({ arrays, name: 'asphalt' })
  material.colorNode = attribute<'vec3'>('color', 'vec3').mul(layBricks({ turn })).mul(scan.detail.mul(0.35).add(0.65))
  material.roughnessNode = scan.rough.max(0.85)
  material.normalNode = cameraViewMatrix.transformDirection(scan.relief.mul(vec3(0.35, 1, 0.35)).normalize())
  return material
}
