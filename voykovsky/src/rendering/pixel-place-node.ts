import { Node, type NodeBuilder } from 'three/webgpu'

/** Place of a pixel on the screen, like three's screenCoordinate, which cannot be used in a normal: light per corner prepares the normal among the corners, and screenCoordinate then stays bound to them */
export class PixelPlaceNode extends Node<'vec2'> {
  constructor() {
    super('vec2')
  }

  override generate(builder: NodeBuilder) {
    // the typings leave it out
    const find: unknown = Reflect.get(builder, 'getFragCoord')
    if (typeof find !== 'function') throw new Error('This renderer has no pixel coordinates')
    return String(Reflect.apply(find, builder, []))
  }
}
