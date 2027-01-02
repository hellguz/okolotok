import { MeshStandardNodeMaterial } from 'three/webgpu'
import { attribute, cameraPosition, float, floor, fract, mix, mx_cell_noise_float, positionWorld, smoothstep, step, uv, vec2, vec3 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { fadeIntoSky } from './fade-into-sky'
import { whitenRoof } from './whiten-roof'

/** Mean of the pane over a whole unit, which stands in for the windows from afar */
const glassShare = 0.21
/** Distances over which the frames and then the windows blend into an even tone */
const ends = { frames: [260, 120], panes: [900, 450] } as const

/** Houses beyond the mapped area: one window per 3.2 x 3 of uv with a pale frame nearby, some lit at night; nothing where uv.y is below zero */
export function createFarHouseMaterial({ environment }: { environment: Environment }) {
  const material = new MeshStandardNodeMaterial({ roughness: 0.92, transparent: true })
  const at = uv().div(vec2(3.2, 3))
  const [cell, within] = [floor(at), fract(at)]
  const distance = positionWorld.distance(cameraPosition).toVar()
  const isWall = step(0, at.y)
  const near = smoothstep(ends.panes[0], ends.panes[1], distance)
  const pane = step(0.3, within.x).mul(step(within.x, 0.7)).mul(step(0.32, within.y)).mul(step(within.y, 0.84))
  const surround = step(0.25, within.x).mul(step(within.x, 0.75)).mul(step(0.28, within.y)).mul(step(within.y, 0.88))
  const glass = mix(float(glassShare), pane, near).mul(isWall).toVar()
  const frame = surround.sub(pane).mul(isWall).mul(smoothstep(ends.frames[0], ends.frames[1], distance))
  // the numbers of neighbouring units differ, and those of every house start elsewhere
  const isLit = step(mx_cell_noise_float(vec3(cell, 7)), environment.uniforms.litWindows.sub(0.001))
  const lamp = mix(vec3(1.25, 0.82, 0.44), vec3(0.95, 1, 1.04), step(0.62, mx_cell_noise_float(vec3(cell, 31))))
  const painted = mix(attribute<'vec3'>('color', 'vec3'), vec3(0.62, 0.6, 0.56), frame.mul(0.7))
  material.colorNode = whitenRoof({ colour: mix(painted, vec3(0.05, 0.055, 0.06), glass.mul(0.85)), environment })
  material.emissiveNode = lamp.mul(isLit).mul(glass).mul(config.windows.farRoomLight)
  material.opacityNode = fadeIntoSky()
  return material
}
