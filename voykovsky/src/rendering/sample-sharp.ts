import type { Node } from 'three/webgpu'
import { float, vec2, vec4 } from 'three/tsl'

/** Catmull-Rom filter from five linear samples, without its four faint corners */
export function sampleSharp({ sample, at, size }: { sample: (at: Node<'vec2'>) => Node<'vec4'>; at: Node<'vec2'>; size: Node<'vec2'> }) {
  const position = at.mul(size).toVar()
  const centre = position.sub(0.5).floor().add(0.5).toVar()
  const f = position.sub(centre).toVar()
  const before = f.mul(f.mul(f.mul(-0.5).add(1)).sub(0.5)).toVar()
  const first = f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1)
  const second = f.mul(f.mul(f.mul(-1.5).add(2)).add(0.5)).toVar()
  const after = f.mul(f).mul(f.mul(0.5).sub(0.5)).toVar()
  const middle = first.add(second).toVar()
  const low = centre.sub(1).div(size).toVar()
  const mid = centre.add(second.div(middle)).div(size).toVar()
  const high = centre.add(2).div(size).toVar()
  const core = sample(mid).toVar()
  const taps = [
    { colour: sample(vec2(mid.x, low.y)), weight: middle.x.mul(before.y) },
    { colour: sample(vec2(low.x, mid.y)), weight: before.x.mul(middle.y) },
    { colour: sample(vec2(high.x, mid.y)), weight: after.x.mul(middle.y) },
    { colour: sample(vec2(mid.x, high.y)), weight: middle.x.mul(after.y) },
  ].map(({ colour, weight }) => ({ colour: colour.toVar(), weight: weight.toVar() }))
  const coreWeight = middle.x.mul(middle.y).toVar()
  const sum = vec4(core.mul(coreWeight)).toVar()
  const total = float(coreWeight).toVar()
  const lowest = vec4(core).toVar()
  const highest = vec4(core).toVar()
  for (const { colour, weight } of taps) {
    sum.addAssign(colour.mul(weight))
    total.addAssign(weight)
    lowest.assign(lowest.min(colour))
    highest.assign(highest.max(colour))
  }
  return sum.div(total).clamp(lowest, highest)
}
