import type { MeshStandardNodeMaterial, Node } from 'three/webgpu'
import { float, Fn, mix, mx_noise_float, positionWorld, smoothstep, vec2, vec3 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { dullSheen } from './dull-sheen'
import { facingUp } from './facing-up'
import { whereSeen } from './where-seen'

/** Roughness of a film of rain on stone */
const filmRough = 0.3

/** Rain on surfaces that look up: they darken and mirror the sky, in spots that dry at different speeds; soaks tells how much of it each place shows (a lawn darkens but does not shine), sheen is the mirrored light it has when dry. colour and roughness are those of the dry surface */
export function addWetness({ material, colour, roughness, environment, soaks = float(1), sheen }: { material: MeshStandardNodeMaterial; colour: Node<'vec3'>; roughness: Node<'float'>; environment: Environment; soaks?: Node<'float'>; sheen?: Node<'float'> }) {
  if (!config.weather.hasWetness) {
    material.colorNode = colour
    material.roughnessNode = roughness
    if (sheen) dullSheen({ material, gloss: sheen })
    return
  }
  const wet = environment.uniforms.wetness.mul(smoothstep(0.5, 0.95, facingUp())).toVar()
  const rain = Fn(() => {
    const [tone, film] = [float(1).toVar(), float(0).toVar()]
    // the noise is only worked out when it rains
    whereSeen(wet, () => {
      const patches = mx_noise_float(positionWorld.mul(vec3(0.9, 0, 0.9))).add(mx_noise_float(positionWorld.mul(vec3(3.7, 0, 3.7))).mul(0.6))
      // most of the ground is only dark with damp; water stands in few places
      const spots = smoothstep(-0.1, 0.55, patches).mul(0.85).add(0.15).toVar()
      // grit stands out of the film, and at a flat angle it mirrors houses and trees more than the sky
      const grain = mx_noise_float(positionWorld.mul(vec3(19, 0, 19))).add(mx_noise_float(positionWorld.mul(vec3(47, 0, 47)))).mul(0.6).add(0.75).clamp(0.15, 1.1)
      tone.assign(mix(float(1), mix(float(0.4), float(0.28), spots), wet))
      film.assign(wet.mul(spots).mul(soaks).mul(grain).mul(0.6))
    })
    return vec2(tone, film)
  })().toVar()
  material.userData.isWetted = true
  material.colorNode = colour.mul(rain.x)
  material.roughnessNode = mix(roughness, float(filmRough), rain.y.mul(0.85))
  if (sheen) dullSheen({ material, gloss: mix(sheen, float(1), rain.y) })
}
