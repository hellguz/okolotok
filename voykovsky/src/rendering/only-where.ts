import type { Node } from 'three/webgpu'
import { Fn, If, vec4 } from 'three/tsl'

/** Works a value out only at pixels where the condition holds and is 0 elsewhere, which saves its cost there; isOn false works it out everywhere */
export function onlyWhere({ condition, make, isOn }: { condition: Node<'bool'>; make: () => Node<'vec4'>; isOn: boolean }): Node<'vec4'> {
  if (!isOn) return make()
  return Fn(() => {
    const value = vec4(0).toVar()
    If(condition, () => {
      value.assign(make())
    })
    return value
  })()
}
