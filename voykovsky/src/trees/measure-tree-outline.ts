import type { TreePart } from './pack-tree-part'

/** Rows of corners up the picture of a tree */
export const outlineRows = 9

/** Metres from the foot of a tree to its top, and at each row the least half width that holds the whole tree on straight lines between the rows, from all sides */
export function measureTreeOutline(parts: TreePart[]) {
  const top = Math.max(...parts.map(findTop))
  const step = top / (outlineRows - 1)
  const widths = new Array<number>(outlineRows).fill(0)
  for (const { position } of parts) for (let i = 0; i < position.length; i += 3) {
    const aside = Math.hypot(position[i], position[i + 2])
    const row = Math.min(Math.max(Math.floor(position[i + 1] / step), 0), outlineRows - 2)
    widths[row] = Math.max(widths[row], aside)
    widths[row + 1] = Math.max(widths[row + 1], aside)
  }
  return { top, widths }
}

function findTop({ position }: TreePart) {
  let top = 0
  for (let i = 1; i < position.length; i += 3) top = Math.max(top, position[i])
  return top
}
