import type { Curve } from './curve'
import type { TramParts } from './tram-parts'
import type { TramShell } from './tram-shell'

/** A border that runs upwards: a fixed place along the shell, or a curve over the height moved by shift */
export type Border = number | { curve: Curve; shift: number }

/** heights are rows of their own between low and high, for borders with narrow bends */
export interface ShellStrip { low: number; high: number; from: Border; to: Border; offset?: number; heights?: number[] }

interface Options extends ShellStrip { parts: TramParts; shell: TramShell; side: number; step: number; isInward?: boolean }

/** Piece of the outside of a tram between two heights and two borders, smooth across its neighbours */
export function addShellStrip({ parts, shell, side, low, high, from, to, step, heights, offset = 0, isInward = false }: Options) {
  const count = Math.max(Math.round((high - low) / step), 1)
  const levels = heights ?? Array.from({ length: count + 1 }, (_, i) => low + ((high - low) * i) / count)
  const middle = (low + high) / 2
  const widths = [low, middle, high].map((y) => readBorder(to, y) - readBorder(from, y))
  // straight parts of the side need no columns
  const isStraight = readBorder(from, low) < shell.noseStart && Math.max(...[low, middle, high].map((y) => readBorder(to, y))) <= shell.noseStart
  const columns = isStraight ? 1 : Math.max(Math.ceil((Math.max(...widths) * 2.6) / step), 1)
  const grid = levels.map((y) => {
    const start = readBorder(from, y)
    const width = Math.max(readBorder(to, y) - start, 0)
    return Array.from({ length: columns + 1 }, (_, k) => {
      const place = shell.place({ side, along: start + (width * k) / columns, y, offset })
      if (isInward) place.normal.negate()
      return place
    })
  })
  for (let i = 1; i < levels.length; i++) for (let k = 1; k <= columns; k++) parts.quad([grid[i - 1][k - 1], grid[i - 1][k], grid[i][k], grid[i][k - 1]])
}

function readBorder(border: Border, y: number) {
  return typeof border === 'number' ? border : border.curve.at(y) + border.shift
}
