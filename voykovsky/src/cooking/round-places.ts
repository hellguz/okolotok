import { fineness } from '../storage/pack-tree'

/** Places to half a millimetre, which a file tells in half the bytes */
export function roundPlaces(places: ArrayLike<number>) {
  return Float32Array.from(places, (value) => Math.round(value * fineness) / fineness)
}
