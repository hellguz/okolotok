import type { Node } from 'three/webgpu'
import { If, wgslFn } from 'three/tsl'
import { config } from '../config'

/** Whether one of the four neighbouring pixels that the chip draws together has a share above 0 */
const isSeenByFour = wgslFn(`fn isSeenByFour(share: f32) -> bool {
  let row = share + abs(dpdxFine(share));
  return row + abs(dpdyFine(row)) > 0.0;
}`)

/**
 * Works out a layer only where its share is above 0, inside a Fn. All four pixels of a block take part, so textures inside still find their level of detail.
 * Everything that is also needed outside of build must become a variable before
 */
export function whereSeen(share: Node<'float'>, build: () => void) {
  if (!config.picture.skipsHidden) return build()
  If(isSeenByFour({ share }), build)
}

/** The same for the parts that only config.groundCost.skipsUnused leaves out */
export function whereShown(share: Node<'float'>, build: () => void) {
  if (!config.groundCost.skipsUnused) return build()
  whereSeen(share, build)
}

/** Works out build only at pixels where isUsed holds, if config.groundCost.skipsUnused asks for it. Neighbouring pixels may differ, so nothing inside may read a texture without naming its level or measure a slope in the picture */
export function whereUsed(isUsed: Node<'bool'>, build: () => void) {
  if (!config.groundCost.skipsUnused) return build()
  If(isUsed, build)
}
