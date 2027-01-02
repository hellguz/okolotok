import { BufferAttribute, BufferGeometry, type TypedArray } from 'three/webgpu'
import type { CornerList } from '../culling/town-shape'

/** A shape as plain lists of numbers, as a worker can hand it to the page */
export interface PlainGeometry { lists: Record<string, CornerList>; index: TypedArray | undefined }

export function toPlainGeometry(geometry: BufferGeometry): PlainGeometry {
  const lists = Object.fromEntries(Object.entries(geometry.attributes).map(([name, attribute]): [string, CornerList] => {
    if (!(attribute instanceof BufferAttribute)) throw new Error(`The list ${name} of a shape is woven into another one`)
    return [name, { array: attribute.array, itemSize: attribute.itemSize, isNormalized: attribute.normalized }]
  }))
  return { lists, index: geometry.index?.array }
}

export function fromPlainGeometry({ lists, index }: PlainGeometry) {
  const geometry = new BufferGeometry()
  for (const [name, { array, itemSize, isNormalized }] of Object.entries(lists)) geometry.setAttribute(name, new BufferAttribute(array, itemSize, isNormalized))
  if (index) geometry.setIndex(new BufferAttribute(index, 1))
  return geometry
}
