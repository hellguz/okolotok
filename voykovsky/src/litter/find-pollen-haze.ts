import type { Node } from 'three/webgpu'
import { mix, smoothstep, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'

/** Added to the density of the air, barely more than on a clear day */
const thickest = 0.0011

/** Pollen in the air: only a low sun shows it, as a little more haze that glows golden around the sun. Turn counts steps of 45 degrees away from the sun; without pollen both are left as they were */
export function findPollenHaze({ environment, turn }: { environment: Environment; turn: Node<'float'> }) {
  const { pollen, sunDirection, daylight } = environment.uniforms
  const seen = pollen.mul(smoothstep(0.5, 0.12, sunDirection.y)).mul(daylight)
  return { density: seen.mul(thickest), tint: mix(vec3(1), vec3(1.22, 1.08, 0.74), seen.mul(smoothstep(1.6, 0, turn))) }
}
