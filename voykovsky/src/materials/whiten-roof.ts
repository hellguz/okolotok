import type { Node } from 'three/webgpu'
import { float, mix, normalWorldGeometry, smoothstep, step, vec2 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { snowLook } from './snow-look'

/** Metres of snow under which a flat roof is white all over */
const closed = 0.02

/** Colour of simple houses beyond the mapped area in rain and snow, which lies on their flat roofs only */
export function whitenRoof({ colour, environment }: { colour: Node<'vec3'>; environment: Environment }) {
  const { snowCover, snowDepth, wetness } = environment.uniforms
  const isRoof = step(0.5, normalWorldGeometry.y)
  const wet = config.weather.hasWetness ? colour.mul(wetness.mul(isRoof.mul(0.25).add(0.1)).oneMinus()) : colour
  if (!config.weather.hasSnow) return wet
  const { colour: white } = snowLook({ environment, shade: float(0.6), slope: vec2(0), dirt: float(0) })
  return mix(wet, white, smoothstep(0, closed, snowDepth).mul(snowCover).mul(isRoof))
}
