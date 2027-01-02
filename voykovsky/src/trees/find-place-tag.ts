/** Detail levels of a tree, from near to remote */
export const levelCount = 5

/** Species and detail level as one number, which a tree brings along to the graphics chip behind its place */
export function findPlaceTag({ level, species }: { level: number; species: number }) {
  return species * levelCount + level
}
