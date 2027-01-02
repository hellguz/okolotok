import type { Node } from 'three/webgpu'
import { max, mix, vec3 } from 'three/tsl'
import { config } from '../config'

/** Turns exposed light into picture tones as cameras do: true middle tones and shade, a soft shoulder for sunlit white, and hues that survive it */
export function developPhoto(light: Node<'vec3'>) {
  const { shoulder, fading } = config.develop
  const room = 1 - shoulder
  const peak = max(light.r, light.g, light.b, 1e-6).toVar()
  const squeezed = peak.sub(shoulder).max(0).add(room).reciprocal().mul(room * room).oneMinus()
  const tone = peak.greaterThan(shoulder).select(squeezed, peak).toVar()
  const white = peak.sub(tone).mul(fading).add(1).reciprocal().oneMinus()
  return mix(light.mul(tone.div(peak)), vec3(tone), white)
}
