import type { Node } from 'three/webgpu'
import { float, smoothstep } from 'three/tsl'
import { config } from '../config'

/** Light of a lamp in one direction next to a bare point of light; down is 1 below the lamp and 0 level with it, distance and radius are in metres. Street lamps throw most of their light far along the road, at 60 to 70 degrees from straight down, and hardly any above that */
export function lampGainAt({ down, distance, radius }: Record<'down' | 'distance' | 'radius', number>) {
  const { below, wide, from, to, ends } = config.lampBeam
  const aside = 1 - down * down
  return (below + wide * aside * aside) * ramp((down - from) / (to - from)) * ramp((radius - distance) / (radius * (1 - ends)))
}

/** The same for a shader */
export function lampGain({ down, distance, radius }: Record<'down' | 'distance' | 'radius', Node<'float'>>) {
  const { below, wide, from, to, ends } = config.lampBeam
  const aside = down.mul(down).oneMinus()
  return aside.mul(aside).mul(wide).add(below).mul(smoothstep(from, to, down)).mul(smoothstep(float(0), radius.mul(1 - ends), radius.sub(distance)))
}

function ramp(share: number) {
  const t = Math.min(Math.max(share, 0), 1)
  return t * t * (3 - 2 * t)
}
