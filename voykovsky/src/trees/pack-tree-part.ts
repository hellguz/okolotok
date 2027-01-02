import type { TreeBuffers } from './create-tree-buffers'

/** Plain numbers, so that a tree can be handed over by a worker; ribbons of twigs have no uv */
export interface TreePart { position: Float32Array<ArrayBuffer>; normal: Int8Array<ArrayBuffer>; uv: Float32Array<ArrayBuffer> | undefined; color: Uint8Array<ArrayBuffer>; index: Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer> }

/** Small number formats keep the many skeletons light on memory */
export function packTreePart({ positions, normals, uvs, colours, indices }: TreeBuffers): TreePart {
  const count = positions.length / 3
  const normal = new Int8Array(count * 4)
  const color = new Uint8Array(colours.length)
  for (let i = 0; i < count; i++) for (let axis = 0; axis < 3; axis++) normal[i * 4 + axis] = Math.round(normals[i * 3 + axis] * 127)
  for (let i = 0; i < colours.length; i++) color[i] = Math.round(colours[i] * 255)
  return {
    position: new Float32Array(positions),
    normal,
    uv: uvs.length > 0 ? new Float32Array(uvs) : undefined,
    color,
    index: count < 65535 ? new Uint16Array(indices) : new Uint32Array(indices),
  }
}
