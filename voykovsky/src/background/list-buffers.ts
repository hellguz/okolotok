/** The memory of all lists of numbers in nested objects, for handing them over without a copy */
export function listBuffers(item: unknown): ArrayBuffer[] {
  if (ArrayBuffer.isView(item)) return item.buffer instanceof ArrayBuffer ? [item.buffer] : []
  return typeof item === 'object' && item !== null ? Object.values(item).flatMap(listBuffers) : []
}
