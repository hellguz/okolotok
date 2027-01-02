import type { Node } from 'three/webgpu'
import { cameraPosition, float, int, mix, positionWorld, smoothstep, texture } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { rimeColour } from './find-rime'
import type { Variable } from './variable'
import { whereSeen } from './where-seen'

/** White frost beyond the mapped area as addFrost() lays it, without its look at walls and roofs, which the map of the shelter does not know there. Holds is the most of it that this ground takes */
export function addFarFrost({ at, holds, ground: { colour, rough, gloss }, environment }: { at: Node<'vec2'>; holds: Node<'float'>; ground: { colour: Variable<'vec3'>; rough: Variable<'float'>; gloss: Variable<'float'> }; environment: Environment }) {
  const { frost } = environment.uniforms
  whereSeen(frost, () => {
    const grain = texture(environment.cover.tile, at.div(1.7)).depth(int(0))
    const flat = positionWorld.sub(cameraPosition).normalize().y.abs().oneMinus().toVar()
    const clumps = smoothstep(0.25, 0.75, grain.a.mul(0.55).add(0.225)).mul(0.65).add(0.35)
    const share = frost.mul(frost.oneMinus().add(1)).mul(holds).mul(clumps).mul(flat.mul(flat).mul(0.5).add(0.75)).clamp().toVar()
    colour.assign(mix(colour, rimeColour, share))
    rough.assign(mix(rough, float(0.85), share))
    gloss.assign(mix(gloss, float(0.5), share))
  })
}
