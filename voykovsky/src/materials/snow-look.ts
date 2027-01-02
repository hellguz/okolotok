import type { Node } from 'three/webgpu'
import { float, mix, vec3 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { dullDayLight } from './dull-day-light'

/** Metres across the tile of loose snow */
export const snowTileWidth = 2.4
/** How far snow turns towards the sun: light creeps on inside it, so its dark side begins later and softer. After wobble-fx, MIT, Copyright (c) 2026 dxu */
const soaked = 0.22
/** Hollows of deep snow, and those of snow pressed by boots, which light no longer gets into */
const [deepColour, pressedColour, topColour] = [vec3(0.7, 0.76, 0.85), vec3(0.64, 0.67, 0.71), vec3(0.88, 0.9, 0.925)]

/** Colour and slope of snow; hollows (shade 0) are bluer, because light that has gone further through snow loses its red. That takes loose snow, so where it is pressed (1) and under clouds they are only darker */
export function snowLook({ environment, shade, slope, dirt, pressed = float(0) }: { environment: Environment; shade: Node<'float'>; slope: Node<'vec2'>; dirt: Node<'float'>; pressed?: Node<'float'> }) {
  const { snowAge, snowDirt, sunDirection, dullDay } = environment.uniforms
  const { hollow, top } = config.dullSnow
  const [dullHollow, dullTop] = [hollow, top].map(([r, g, b]) => vec3(r, g, b))
  const white = mix(mix(mix(deepColour, pressedColour, pressed), dullHollow, dullDay), mix(topColour, dullTop, dullDay), mix(shade, shade.clamp(0, 1.1), dullDay.max(pressed)))
  const colour = mix(white, vec3(0.42, 0.405, 0.38), dirt.max(snowAge.mul(shade.mul(0.2).add(0.06))).mul(snowDirt).clamp())
  const lost = slope.dot(slope).add(1).inverseSqrt().oneMinus()
  // clouds light snow from all over the sky, so there it turns nowhere
  return { colour: colour.mul(dullDayLight({ environment, aside: slope, lost })), relief: vec3(slope.x, 1, slope.y).add(vec3(sunDirection).mul(dullDay.mul(-soaked).add(soaked))) }
}
