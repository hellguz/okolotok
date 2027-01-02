/** Columns and rows of the texture of German posters and menus */
export const billGrid = { columns: 4, rows: 2, width: 512, height: 720 }
/** The first cells are posters for columns, the others menus */
export const billsOnColumn = 6

/** u0, v0, u1, v1 of a poster or menu */
export function billPlaces(index: number) {
  const { columns, rows } = billGrid
  const [column, row] = [index % columns, Math.floor(index / columns) % rows]
  return [column / columns, 1 - (row + 1) / rows, (column + 1) / columns, 1 - row / rows]
}
