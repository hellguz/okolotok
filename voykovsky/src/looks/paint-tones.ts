import type { Node } from 'three/webgpu'
import { mix, smoothstep } from 'three/tsl'
import { findTone } from './find-tone'
import type { LookSource } from './look-source'
import { pickColour } from './pick-colour'

/** Paints a picture colour with the palette as far as the look asks for; separation gathers the tones around the five colours */
export function paintTones({ source: { palette, uniforms }, colour, separation }: { source: LookSource; colour: Node<'vec3'>; separation?: Node<'float'> }) {
  const tone = findTone({ colour, night: uniforms.night }).toVar()
  const steps = tone.mul(4)
  const gathered = separation ? mix(tone, steps.floor().add(smoothstep(0, 1, steps.fract())).div(4), separation) : tone
  return mix(colour, pickColour({ palette, tone: gathered }), uniforms.strength)
}
