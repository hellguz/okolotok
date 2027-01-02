import { Node, NodeUpdateType, type NodeFrame } from 'three/webgpu'

/** Has the finished picture drawn before the look that reads it. Reading its texture directly instead allows more than one sample, at any place */
export class AfterPictureNode extends Node<'vec4'> {
  /** While a look is only being prepared nothing may be drawn */
  isPreparing = true
  private readonly steps: Node[]
  private readonly look: Node<'vec4'>

  constructor({ steps, look }: { steps: Node[]; look: Node<'vec4'> }) {
    super('vec4')
    this.steps = steps
    this.look = look
    this.updateBeforeType = NodeUpdateType.FRAME
  }

  override setup() {
    return this.look
  }

  override updateBefore(frame: NodeFrame) {
    if (this.isPreparing) return false
    for (const step of this.steps) frame.updateBeforeNode(step)
  }
}
