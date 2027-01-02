import { MeshStandardNodeMaterial } from 'three/webgpu'
import { attribute, cameraPosition, float, floor, fract, mix, mx_cell_noise_float, normalWorldGeometry, positionWorld, smoothstep, step, uv, vec2, vec3 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { fadeIntoSky } from './fade-into-sky'
import { whitenRoof } from './whiten-roof'

/** Share of a far wall that is glass */
const glassShare = 0.26

/** Far houses: rows of windows that blend into an even tone before they would flicker, a few of them lit at night; uv is in metres */
export function createSkylineMaterial({ environment }: { environment: Environment }) {
  const material = new MeshStandardNodeMaterial({ roughness: 0.95, transparent: true })
  const at = uv().div(vec2(3.2, 3))
  const [cell, within] = [floor(at), fract(at)]
  const isWall = step(normalWorldGeometry.y, 0.5)
  const pane = step(0.25, within.x).mul(step(within.x, 0.75)).mul(step(0.3, within.y)).mul(step(within.y, 0.82))
  const near = smoothstep(1100, 650, positionWorld.distance(cameraPosition))
  const glass = mix(float(glassShare), pane, near).mul(isWall).toVar()
  const isLit = step(mx_cell_noise_float(vec3(cell, 7)), environment.uniforms.litWindows.sub(0.001))
  const lamp = mix(vec3(1.25, 0.82, 0.44), vec3(0.95, 1, 1.04), step(0.62, mx_cell_noise_float(vec3(cell, 31))))
  material.colorNode = whitenRoof({ colour: attribute<'vec3'>('color', 'vec3').mul(glass.mul(-0.6).add(1)), environment })
  material.emissiveNode = lamp.mul(isLit).mul(glass).mul(config.windows.farRoomLight)
  material.opacityNode = fadeIntoSky()
  return material
}
