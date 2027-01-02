import { BufferAttribute, type BufferGeometry } from 'three/webgpu'
import { packAttributes } from './pack-attributes'

/** Lists that were packed before, as the cells of one builder share theirs */
const known = new WeakMap<object, BufferAttribute>()

/** Gives a geometry its normals and colours as whole numbers, see packAttributes; for shapes of which nothing on the page reads more than their places. Returns the geometry */
export function packGeometry(geometry: BufferGeometry) {
  for (const name of ['normal', 'color']) {
    const attribute = geometry.getAttribute(name)
    if (!(attribute instanceof BufferAttribute)) continue
    const packed = known.get(attribute) ?? packAttributes({ attributes: { [name]: attribute } })[name]
    known.set(attribute, packed)
    geometry.setAttribute(name, packed)
  }
  return geometry
}
