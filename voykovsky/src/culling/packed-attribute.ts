import { BufferAttribute, type TypedArray } from 'three/webgpu'
import type { CornerList } from './town-shape'

/** A list of corners that the graphics chip reads in a way three.js has no name for: three.js takes it for what its numbers are, and rendering/read-packed-lists.ts tells the chip the real format */
export class PackedAttribute extends BufferAttribute {
  readonly format: string

  constructor({ array, itemSize, format }: { array: TypedArray; itemSize: number; format: string }) {
    super(array, itemSize, true)
    this.format = format
  }
}

/** The list of a shape as three.js draws it */
export function createAttribute({ array, itemSize, isNormalized, format }: CornerList) {
  return format ? new PackedAttribute({ array, itemSize, format }) : new BufferAttribute(array, itemSize, isNormalized)
}
