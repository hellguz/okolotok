import type { Node } from 'three/webgpu'
import { float, mix, smoothstep, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'

/** What water leaves of the light of a leaf */
const soaked = 0.52

/** Colour of a fallen leaf: tone runs from 0 yellow over orange and tan to 1 brown, maple says how much it glows. Decay browns and muddies it, and water darkens it; frost comes later, see find-leaf-crust.ts */
export function leafTone({ environment, tone, maple }: { environment: Environment; tone: Node<'float'>; maple: Node<'float'> }) {
  const { litterDecay, wetness } = environment.uniforms
  // no leaf keeps its yellow, but they do not all turn on the same day
  const age = tone.mul(litterDecay.mul(0.28).add(0.72)).add(litterDecay.mul(1.1).sub(tone.mul(litterDecay).mul(0.55)))
  const yellow = mix(vec3(0.52, 0.37, 0.075), vec3(0.6, 0.36, 0.035), maple)
  const orange = mix(vec3(0.43, 0.25, 0.06), vec3(0.5, 0.2, 0.035), maple)
  const young = mix(yellow, orange, smoothstep(0.1, 0.4, age))
  const tan = mix(young, vec3(0.28, 0.165, 0.07), smoothstep(0.35, 0.65, age))
  const brown = mix(tan, vec3(0.125, 0.075, 0.042), smoothstep(0.65, 0.95, age))
  const muddy = mix(brown, vec3(0.05, 0.036, 0.024), smoothstep(1, 1.6, age))
  return muddy.mul(mix(float(1), float(soaked), wetness))
}
