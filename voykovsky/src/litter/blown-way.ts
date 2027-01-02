import { Vector2 } from 'three/webgpu'
import { uniform } from 'three/tsl'
import type { Environment } from '../environment/environment'

/** Metres that the wind has blown so far; it moves the gusts, which grass, leaves and fluff share */
export const blownWay = uniform(new Vector2())

/** Call once per frame, before anything that the wind moves */
export function followWind({ environment, seconds }: { environment: Environment; seconds: number }) {
  const { wind, windDirection } = environment.uniforms
  blownWay.value.x += Math.cos(windDirection.value) * wind.value * seconds
  blownWay.value.y += Math.sin(windDirection.value) * wind.value * seconds
}
