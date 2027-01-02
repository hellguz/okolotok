import { fieldGrid } from './field-grid'
import type { Wall } from './list-walls'

/** Metres in front of a wall from which its snow is taken, how far that goes on behind the wall, and past its ends */
const taken = 0.04
const depth = 0.4
const { wide, rim, pace } = fieldGrid

/** Lets the snow in front of walls go on inside the houses, so that evening it out does not pull it away from them */
export function fillBehindWalls({ walls, left, top, fields }: { walls: Wall[]; left: number; top: number; fields: Float32Array[] }) {
  for (const { from: [x, z], to: [u, w] } of walls) {
    const length = Math.hypot(u - x, w - z)
    const [along, aside] = [[(u - x) / length, (w - z) / length], [(w - z) / length, (x - u) / length]]
    for (let far = 0; far <= length; far += pace * 0.7) {
      const [px, pz] = [(x + along[0] * far - left) / pace + rim, (z + along[1] * far - top) / pace + rim]
      if (px < -6 || pz < -6 || px > wide + 6 || pz > wide + 6) continue
      const source = findPlace({ column: px + (aside[0] * taken) / pace, row: pz + (aside[1] * taken) / pace })
      if (source === undefined) continue
      for (let back = pace * 0.7; back <= depth; back += pace * 0.7) {
        const target = findPlace({ column: px - (aside[0] * back) / pace, row: pz - (aside[1] * back) / pace })
        if (target !== undefined) for (const values of fields) values[target] = values[source]
      }
    }
  }
}

function findPlace({ column, row }: { column: number; row: number }) {
  const [c, r] = [Math.round(column), Math.round(row)]
  return c < 0 || r < 0 || c >= wide || r >= wide ? undefined : r * wide + c
}
