import { BufferAttribute } from 'three/webgpu'
import { PackedAttribute } from './packed-attribute'
import { colourFormat, packColours } from '../geometry/pack-colours'
import { packNormals } from '../geometry/pack-normals'

/** The same corners in less memory: normals and colours as whole numbers, which shaders read like before; shapes without normals stay without. Places and picture places stay as they are. Lists that are a part of a larger one, as a builder hands them over, come back on their own */
export function packAttributes({ attributes, hasFineNormals = false }: { attributes: Record<string, BufferAttribute>; hasFineNormals?: boolean }) {
  const packed = { ...attributes }
  const { normal, color } = attributes
  if (normal?.array instanceof Float32Array && normal.itemSize === 3) packed.normal = new BufferAttribute(packNormals({ values: normal.array, isFine: hasFineNormals }), 3, true)
  const colours = color?.array instanceof Float32Array && color.itemSize === 3 ? packColours(color.array) : undefined
  if (colours) packed.color = new PackedAttribute({ array: colours, itemSize: 4, format: colourFormat })
  for (const [name, { array, itemSize, normalized }] of Object.entries(packed)) if (array.byteLength < array.buffer.byteLength) packed[name] = new BufferAttribute(array.slice(), itemSize, normalized)
  return packed
}
