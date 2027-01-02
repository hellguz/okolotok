import { DoubleSide, MeshStandardNodeMaterial, type Node } from 'three/webgpu'
import { cameraViewMatrix, float, length, mix, mx_noise_float, positionWorld, sin, step, time, uv, vec2, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'

/** Water of fountains: the surface in the basin and the jets. Both vanish out of season */
export function createFountainWater({ uniforms: { fountains } }: Environment) {
  return { pool: createPool(step(0.5, fountains)), jet: createJet(step(0.5, fountains)) }
}

function createPool(isRunning: Node<'float'>) {
  const material = new MeshStandardNodeMaterial({ roughness: 0.06, side: DoubleSide })
  const at = positionWorld.xz
  const ripples = vec2(mx_noise_float(vec3(at.mul(5), time.mul(1.3))), mx_noise_float(vec3(at.mul(5).add(40), time.mul(1.3))))
  const small = vec2(sin(at.x.mul(31).add(time.mul(5))), sin(at.y.mul(27).sub(time.mul(4.3)))).mul(0.25)
  const slope = ripples.add(small).mul(0.11)
  material.colorNode = mix(vec3(0.05, 0.12, 0.12), vec3(0.12, 0.22, 0.21), length(ripples))
  material.normalNode = cameraViewMatrix.transformDirection(vec3(slope.x, 1, slope.y).normalize())
  material.opacityNode = isRunning
  material.alphaTest = 0.5
  material.userData.staysBare = true
  return material
}

/** Falling water breaks into drops: streaks with gaps that move along the stream */
function createJet(isRunning: Node<'float'>) {
  const material = new MeshStandardNodeMaterial({ roughness: 0.15, side: DoubleSide })
  const drops = mx_noise_float(vec3(uv().x.mul(60), positionWorld.y.mul(14).add(time.mul(9)), positionWorld.x.mul(9)))
  material.colorNode = vec3(float(0.72), 0.78, 0.8)
  material.opacityNode = step(-0.12, drops).mul(isRunning)
  material.alphaTest = 0.5
  material.userData.staysBare = true
  return material
}
