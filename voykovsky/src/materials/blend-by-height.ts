import type { Node } from 'three/webgpu'
import { max, mix, positionView, smoothstep } from 'three/tsl'
import { config } from '../config'

/** Heights count this much against the shares; below 1 - softness, so a share of 0 or 1 stays as it is */
const strength = 0.7
/** How far below the highest layer another one still shows */
const softness = 0.2

/** Share of the layer on top where the higher places of both layers win over the lower ones; far away it returns the plain share */
export function blendByHeight({ share, over, under }: { share: Node<'float'>; over: Node<'float'>; under: Node<'float'> }) {
  if (!config.picture.blendsByHeight) return share
  const above = over.mul(strength).add(share).toVar()
  const below = under.mul(strength).add(share.oneMinus()).toVar()
  const floor = max(above, below).sub(softness).toVar()
  const [top, base] = [above.sub(floor).max(0).toVar(), below.sub(floor).max(0).toVar()]
  return mix(top.div(top.add(base)), share, smoothstep(15, 35, positionView.z.negate()))
}
