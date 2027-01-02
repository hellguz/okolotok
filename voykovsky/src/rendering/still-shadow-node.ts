import { ShadowNode } from 'three/webgpu'

/** Sun shadow of things that stand still. It is drawn in the middle of a picture, so whatever is added to its map has to be told */
export class StillShadowNode extends ShadowNode {
  /** Called right after the map was drawn anew */
  onDrawn: (() => void) | undefined = undefined

  updateShadow(frame: Parameters<ShadowNode['updateShadow']>[0]) {
    super.updateShadow(frame)
    this.onDrawn?.()
  }
}
