import type { Node } from 'three/webgpu'
import { float, Fn, If, int, positionWorld, smoothstep, texture } from 'three/tsl'
import type { Environment } from '../environment/environment'

/** Metres of the picture that makes the dust uneven */
const dustWidth = 1.7

/** Share of yellow dust on everything that faces up, most of it seen on the paint of cars; costs one comparison while there is no pollen */
export function pollenOnThings({ environment, up, most }: { environment: Environment; up: Node<'float'>; most: number }): Node<'float'> {
  const { pollen, wetness } = environment.uniforms
  return Fn(() => {
    const share = float(0).toVar()
    If(pollen.greaterThan(0), () => {
      const uneven = texture(environment.cover.tile, positionWorld.xz.div(dustWidth)).depth(int(0))
      share.assign(pollen.mul(smoothstep(0.35, 0.95, up)).mul(uneven.r.mul(0.7).add(uneven.a.mul(0.3)).add(0.35)).mul(wetness.oneMinus()).mul(most))
    })
    return share
  })()
}
