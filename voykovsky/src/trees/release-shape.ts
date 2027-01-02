import type { TreePart } from './pack-tree-part'

/** Empties the lists of a shape that nothing reads again, so that the page can let go of them; they keep their kinds */
export function releaseShape(shape: TreePart) {
  Object.assign(shape, { position: new Float32Array(0), normal: new Int8Array(0), uv: shape.uv && new Float32Array(0), color: new Uint8Array(0), index: shape.index.slice(0, 0) })
}
