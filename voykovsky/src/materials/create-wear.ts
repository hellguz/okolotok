import type { Node, Texture } from 'three/webgpu'
import { floor, mix, normalWorldGeometry, positionWorld, smoothstep, texture, uniform, vec2, vec3 } from 'three/tsl'
import { config } from '../config'

/** Soot and washed-out patches as a factor for the colour of an outside wall; strength 1 is an old house by a busy street; courses is the height in metres over which the tone of bricks drifts; pattern holds soft patches in blue */
export function createWear({ strength: wanted, courses = 0, pattern }: { strength: number; courses?: number; pattern: Texture }): Node<'vec3'> {
  if (!config.weathering.isOn) return vec3(1)
  const strength = uniform(wanted * config.weathering.amount)
  const { x, y, z } = positionWorld
  const normal = normalWorldGeometry
  const isUpright = smoothstep(0.7, 0.3, normal.y.abs())
  const along = x.mul(normal.z).sub(z.mul(normal.x))
  // keeps opposite walls from sharing one pattern
  const side = floor(normal.x.mul(2).add(normal.z.mul(5)).add(0.5)).mul(0.37)
  // sizes that never meet again within a street
  const wide = readPatches({ pattern, spot: vec2(along.div(23.7).add(side), y.div(17.3)) })
  const near = readPatches({ pattern, spot: vec2(along.div(5.3).add(side.mul(2)), y.div(7.1)) })
  const soot = smoothstep(-0.05, 0.6, wide.mul(0.65).add(near.mul(0.5)))
  const faded = smoothstep(0.1, 0.6, near.negate().add(wide.mul(0.3)))
  const dirt = soot.mul(0.2).mul(strength).mul(isUpright)
  // soot is a little colder than the wall, faded plaster a little paler
  const plain = mix(vec3(1), vec3(0.55, 0.57, 0.6), dirt.mul(1.8)).mul(faded.mul(strength.mul(0.06)).add(1))
  const tint = config.facades.unevenness ? plain.mul(createUnevenness({ pattern, along: along.add(side.mul(50)), height: y }).mul(strength).mul(isUpright).add(1)) : plain
  if (!courses) return tint
  // bricks came in batches that were mixed on the scaffold, so tones drift softly and never end along a course
  const tone = readPatches({ pattern, spot: vec2(along.div(13.1).add(side.mul(3)), y.div(uniform(courses * 6))) })
  return tint.mul(tone.mul(strength.mul(0.13)).mul(isUpright).add(1))
}

/** Coats of paint that differ within a few metres, and long narrow ways of rain, which only darken */
function createUnevenness({ pattern, along, height }: { pattern: Texture; along: Node<'float'>; height: Node<'float'> }) {
  const coat = readPatches({ pattern, spot: vec2(along.div(2.9), height.div(2.3)) })
  const rain = readPatches({ pattern, spot: vec2(along.div(1.7), height.div(19.1)) })
  return coat.mul(0.16).add(rain.min(0).mul(0.28)).mul(config.facades.unevenness)
}

/** Values around 0, mostly within a half */
function readPatches({ pattern, spot }: { pattern: Texture; spot: Node<'vec2'> }) {
  return texture(pattern, spot).b.sub(0.5).mul(1.5)
}
