import place from 'place-data'
import type { Node } from 'three/webgpu'
import { mix, smoothstep, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { readGroundState } from '../weather/read-ground-state'
import { groundNoise } from './ground-noise'
import type { GroundNoise } from './read-ground-noise'

const dustColour = vec3(...(place.ground.worn?.sand ?? [0.2, 0.17, 0.127]))

/** Sand and dry earth that lie on hard ground: share of the ground they hide and their colour. The amount is red of the soil map; rain makes them darker, and mud takes over from there */
export function createDryDust({ environment, at, medium, height, noise = groundNoise }: { environment: Environment; at: Node<'vec2'>; medium: Node<'float'>; height: Node<'float'>; noise?: GroundNoise }) {
  const carried = readGroundState({ environment, at }).x
  const fine = noise(at.mul(2.1).add(23), 2.1)
  // sand gathers between the stones first
  const share = smoothstep(0.14, 0.85, carried.add(medium.mul(0.12)).add(fine.mul(0.14)).sub(height.sub(0.5).mul(0.3))).mul(0.68)
  return { share, colour: dustColour.mul(fine.mul(0.12).add(1)).mul(mix(1, 0.42, environment.uniforms.damp)) }
}
