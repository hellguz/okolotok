import { areaSize } from '../place/area-size'

/** Metres per cell */
const cell = 2
/** A little more than the area, for those who come and go */
const [halfX, halfZ] = [areaSize.halfX + 4, areaSize.halfZ + 4]
const [columns, rows] = [(halfX * 2) / cell, (halfZ * 2) / cell]

/** Who is where: people in cells of 2 m, kept as linked lists that only change when somebody enters another cell */
export class PeopleGrid {
  private first = new Int16Array(columns * rows).fill(-1)
  private next: Int16Array
  private previous: Int16Array
  private cells: Int32Array

  constructor(capacity: number) {
    this.next = new Int16Array(capacity).fill(-1)
    this.previous = new Int16Array(capacity).fill(-1)
    this.cells = new Int32Array(capacity).fill(-1)
  }

  put(person: number, x: number, z: number) {
    const at = findCell(x, z)
    if (at === this.cells[person]) return
    this.remove(person)
    const other = this.first[at]
    this.next[person] = other
    this.previous[person] = -1
    if (other >= 0) this.previous[other] = person
    this.first[at] = person
    this.cells[person] = at
  }

  remove(person: number) {
    const at = this.cells[person]
    if (at < 0) return
    const before = this.previous[person]
    const after = this.next[person]
    if (before >= 0) this.next[before] = after
    else this.first[at] = after
    if (after >= 0) this.previous[after] = before
    this.cells[person] = -1
  }

  /** Writes everyone in the cells within some cells of a place to found, as many as fit, and returns their number */
  collect(x: number, z: number, reach: number, found: Int16Array) {
    const column = Math.floor((x + halfX) / cell)
    const row = Math.floor((z + halfZ) / cell)
    let count = 0
    for (let r = Math.max(row - reach, 0); r <= Math.min(row + reach, rows - 1); r++) {
      for (let c = Math.max(column - reach, 0); c <= Math.min(column + reach, columns - 1); c++) {
        for (let person = this.first[r * columns + c]; person >= 0; person = this.next[person]) {
          if (count === found.length) return count
          found[count++] = person
        }
      }
    }
    return count
  }
}

function findCell(x: number, z: number) {
  const column = Math.min(Math.max(Math.floor((x + halfX) / cell), 0), columns - 1)
  const row = Math.min(Math.max(Math.floor((z + halfZ) / cell), 0), rows - 1)
  return row * columns + column
}
