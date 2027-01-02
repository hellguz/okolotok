import type { Node } from 'three/webgpu'
import { If, mix, smoothstep, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import type { Variable } from '../materials/variable'
import { readPrints } from './read-prints'

/** Colour of thin mud that soles leave */
const mudColour = vec3(0.105, 0.086, 0.064)

/** Prints on ground without snow: wet or muddy soles on dry stones, and hollows in soft earth. Costs one comparison while there are none */
export function addPrintMarks({ at, ground: { colour, relief, rough }, shares: { lawn }, environment }: { at: Node<'vec2'>; ground: { colour: Variable<'vec3'>; relief: Variable<'vec3'>; rough: Variable<'float'> }; shares: { lawn: Node<'float'> }; environment: Environment }) {
  const { prints: { isUsed, marks, earth } } = environment.cover
  const { snowCover, mud } = environment.uniforms
  If(isUsed.greaterThan(0).and(marks.add(mud).greaterThan(0)), () => {
    const prints = readPrints({ environment, at })
    // under snow every sole is wet, so all prints mark the stones that are swept
    const wet = mix(smoothstep(0.02, 0.4, prints.z), smoothstep(0.35, 0.8, prints.w), snowCover).mul(marks).mul(lawn.oneMinus()).toVar()
    colour.assign(mix(colour.mul(wet.mul(-0.55).add(1)), mudColour, wet.mul(earth).mul(0.35)))
    rough.assign(mix(rough, 0.5, wet.mul(0.7)))
    const sunk = prints.z.mul(-2).clamp().mul(lawn).mul(snowCover.oneMinus()).mul(mud).toVar()
    colour.assign(mix(colour, mudColour, sunk.mul(1.4).min(0.7)))
    relief.x.addAssign(prints.x.mul(lawn).mul(mud).mul(snowCover.oneMinus()).mul(0.7))
    relief.z.addAssign(prints.y.mul(lawn).mul(mud).mul(snowCover.oneMinus()).mul(0.7))
  })
}
