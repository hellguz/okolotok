import { BufferGeometry, Float32BufferAttribute } from 'three'

/** One shape without an index from several */
export function joinShapes(shapes: BufferGeometry[]) {
  const flat = shapes.map((shape) => shape.index ? shape.toNonIndexed() : shape)
  const joined = new BufferGeometry()
  for (const name of ['position', 'normal']) joined.setAttribute(name, new Float32BufferAttribute(flat.flatMap((shape) => Array.from(shape.getAttribute(name).array)), 3))
  return joined
}
