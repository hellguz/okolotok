import type { Area } from './area'
import type { GroundLines } from './create-ground-lines'
import { groundHeight } from './ground-height'

/** The ground as its grid draws it: heights where the lines cross, each worked out once, when it is first asked for */
export class DrawnGround {
  readonly lines: GroundLines
  private area: Area
  private heights = new Map<number, number>()

  constructor({ area, lines }: { area: Area; lines: GroundLines }) {
    this.area = area
    this.lines = lines
  }

  /** Height at the crossing of two lines, by their numbers */
  heightAt({ column, row }: { column: number; row: number }) {
    const { area, lines: { xs, zs }, heights } = this
    const key = row * xs.length + column
    const known = heights.get(key)
    if (known !== undefined) return known
    const height = groundHeight({ area, x: xs[column], z: zs[row] })
    heights.set(key, height)
    return height
  }
}
