import type { Node } from 'three/webgpu'
import { float, int, mix, positionWorld, smoothstep, texture, vec2 } from 'three/tsl'
import type { Environment } from '../environment/environment'

/** How far roofs face up from which snow never slides off them */
const level = { from: 0.985, to: 0.995 }
/** Metres across the picture that tells where scraps of the slid snow stay */
const patch = 11

/** Share of the snow of the ground that lies on a metal roof: all of it on level ones, scraps on steep ones once theirs has slid off */
export function findRoofCover({ environment, up }: { environment: Environment; up: Node<'float'> }): Node<'float'> {
  const { roofSnow } = environment.uniforms
  const tile = texture(environment.cover.tile, vec2(positionWorld.x.add(positionWorld.y.mul(0.8)), positionWorld.z.sub(positionWorld.y.mul(0.8))).div(patch)).depth(int(0))
  const scraps = smoothstep(0.56, 0.7, tile.r.mul(0.7).add(tile.a.mul(0.3)))
  const lies = mix(float(1), scraps, roofSnow.x).mul(roofSnow.y)
  return mix(lies, float(1), smoothstep(level.from, level.to, up))
}
