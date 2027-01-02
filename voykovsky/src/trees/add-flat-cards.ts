import type { TreePart } from './pack-tree-part'

/** Indices of a card with a fold, and of the flat one through its four outer corners */
const foldedStep = 12
export const flatStep = 6

/** The cards of the nearest leaves have a fold along their middle, four triangles each. From some metres on nobody sees the fold, so the same corners are listed once more as flat cards of two triangles, behind the folded ones, and after them the snow on the boughs again, since a part is drawn in one go. firstCushion is where that snow begins among the folded cards */
export function addFlatCards({ shape, firstCushion }: { shape: TreePart; firstCushion: number }) {
  const { index } = shape
  const cards = firstCushion / foldedStep
  const firstFlat = index.length
  const firstFlatCushion = firstFlat + cards * flatStep
  const joined = new (index instanceof Uint32Array ? Uint32Array : Uint16Array)(firstFlatCushion + index.length - firstCushion)
  joined.set(index)
  for (let card = 0; card < cards; card++) {
    // corners come in two rows of three, and the middle one of each row lies in the fold
    const corner = index[card * foldedStep]
    joined.set([corner, corner + 2, corner + 5, corner, corner + 5, corner + 3], firstFlat + card * flatStep)
  }
  joined.set(index.subarray(firstCushion), firstFlatCushion)
  return { shape: { ...shape, index: joined }, firstFlat, firstFlatCushion }
}
