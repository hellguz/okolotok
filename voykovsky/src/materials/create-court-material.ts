import { MeshStandardNodeMaterial } from 'three/webgpu'
import { attribute, cameraPosition, mix, mx_noise_float, positionLocal, positionWorld, uv } from 'three/tsl'

/** Rubber of sports grounds with its lines; uv.x says how far a layer moves towards the camera, so that lines lie above the rubber and rubber above the ground from afar too */
export function createCourtMaterial() {
  const material = new MeshStandardNodeMaterial({ roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  const faded = mx_noise_float(positionWorld.xz.mul(0.35)).mul(0.12)
  const crumbs = mx_noise_float(positionWorld.xz.mul(60)).mul(0.08)
  material.colorNode = attribute<'vec3'>('color', 'vec3').mul(faded.add(crumbs).add(1))
  material.positionNode = mix(positionLocal, cameraPosition, uv().x)
  return material
}
