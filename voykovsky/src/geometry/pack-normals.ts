/** Steps from 0 to 1 in one byte and in two */
const [coarse, fine] = [127, 32767]

/** Directions of length one as whole numbers that the graphics chip reads as -1 to 1: a quarter of the memory in bytes, which are off by up to 0.4 degrees, or half of it where isFine asks for pairs of bytes, which the nearly level ground needs for its mirror images */
export function packNormals({ values, isFine = false }: { values: Float32Array; isFine?: boolean }) {
  const packed = isFine ? new Int16Array(values.length) : new Int8Array(values.length)
  const steps = isFine ? fine : coarse
  // the list cuts off what follows the point, so half a step away from zero rounds; much faster than Math.round
  for (let i = 0; i < values.length; i++) packed[i] = values[i] * steps + (values[i] < 0 ? -0.5 : 0.5)
  return packed
}
