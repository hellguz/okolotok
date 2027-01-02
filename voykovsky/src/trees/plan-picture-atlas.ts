/** Pixels from the upper left corner of the atlas */
export interface PictureCell { x: number; y: number; width: number; height: number }

/** Empty pixels around each picture */
export const pad = 4

const atlasWidth = 4096
/** Cells begin at multiples of this, so that three mipmap levels do not mix neighbours */
const grid = 8

/** Places the pictures of all trees, one row of directions per tree, on shelves of about the same height. width and height are those of one direction in pixels; the cells come in the order of the sizes and are that of the first direction */
export function planPictureAtlas({ sizes, directions }: { sizes: { width: number; height: number }[]; directions: number }) {
  const cells = sizes.map(({ width, height }): PictureCell => ({ x: 0, y: 0, width: align(width), height: align(height) }))
  let [x, y, shelf] = [0, 0, 0]
  for (const cell of [...cells].sort((a, b) => b.height - a.height)) {
    const strip = cell.width * directions
    if (strip > atlasWidth) throw new Error('A tree is too wide for the picture atlas')
    if (x + strip > atlasWidth) [x, y, shelf] = [0, y + shelf, 0]
    Object.assign(cell, { x, y })
    x += strip
    shelf = Math.max(shelf, cell.height)
  }
  return { cells, width: atlasWidth, height: Math.max(y + shelf, grid) }
}

function align(length: number) {
  return Math.ceil(length / grid) * grid
}
