import type { Node } from 'three/webgpu'
import { float, Fn, If, int, mix, positionWorld, select, smoothstep, texture, vec3, vec4 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { leafKinds } from '../litter/leaf-kinds'
import { leafTone } from '../litter/leaf-tone'
import { readLitter } from '../litter/read-litter'

/** Share of leaves on cars, steps and benches under a crown, and along the edges of roofs, where gutters stop them */
const thickness = { things: 0.1, eaves: 0.2 }

/** Colour of the few fallen leaves on everything that faces up, with their share in alpha; soaked is what water leaves of the light of the thing, which leaves have to make up for. Costs one comparison outside autumn */
export function leavesOnThings({ environment, up, soaked }: { environment: Environment; up: Node<'float'>; soaked: number }): Node<'vec4'> {
  const { litter, litterDecay, wetness } = environment.uniforms
  return Fn(() => {
    const result = vec4(0).toVar()
    If(litter.greaterThan(0).and(up.greaterThan(0.72)), () => {
      const { under, distance, maple } = readLitter({ environment, place: positionWorld.xz })
      const isHouse = distance.lessThan(-0.05)
      const density = litter.mul(under).mul(litterDecay.mul(-0.5).add(1)).mul(select(isHouse, smoothstep(-1.3, -0.2, distance).mul(thickness.eaves), float(thickness.things)))
      const isMaple = maple.greaterThan(0.5)
      const leaf = texture(environment.cover.tile, positionWorld.xz.div(select(isMaple, float(leafKinds.maple.width), float(leafKinds.heart.width)))).depth(select(isMaple, int(leafKinds.maple.layer), int(leafKinds.heart.layer))).toVar()
      const tone = leafTone({ environment, tone: leaf.r, maple: select(isMaple, float(1), float(0)) })
      const lit = leaf.g.sub(0.5).add(leaf.b.sub(0.5)).mul(0.35).add(1)
      result.assign(vec4(vec3(tone.mul(lit)).div(mix(float(1), float(soaked), wetness)), smoothstep(density, density.sub(0.012), leaf.a)))
    })
    return result
  })()
}
