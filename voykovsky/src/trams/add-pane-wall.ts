import { addShellStrip } from './add-shell-strip'
import { roundOutline } from './round-outline'
import type { TramKit } from './tram-kit'
import type { PaintName } from './tram-paints'
import type { Place, TramParts } from './tram-parts'
import type { TramShell } from './tram-shell'

export interface Cell { from: number; to: number; low: number; high: number }
interface Options { kit: TramKit; shell: TramShell; side: number; cell: Cell; hole: Cell; radius: number; paint: PaintName; inner: PaintName; offset?: number; depth?: number }

const rubber = 0.024

/** Piece of a wall with one pane in it that has round corners and a black rubber frame, painted on both sides. Along the straight part of a shell only */
export function addPaneWall({ kit: { parts, glass, isNear }, shell, side, cell, hole, radius, paint, inner, offset = 0, depth = 0.045 }: Options) {
  const steps = isNear ? 4 : 1
  const bars = [{ ...cell, high: hole.low }, { ...cell, low: hole.high }, { ...hole, from: cell.from, to: hole.from }, { ...hole, from: hole.to, to: cell.to }]
  for (const isInward of isNear ? [false, true] : [false]) {
    const [own, level] = isInward ? [inner, offset - depth] : [paint, offset]
    parts.use({ paint: own })
    for (const bar of bars) if (bar.to - bar.from > 0.001 && bar.high - bar.low > 0.001) addShellStrip({ parts, shell, side, step: 0.45, ...bar, offset: level, isInward })
    addCorners({ parts, shell, side, hole, radius, steps, offset: level, isInward })
  }
  const frame = draw({ shell, side, hole, radius, steps, inset: 0, offset: offset + 0.004 })
  const pane = draw({ shell, side, hole, radius, steps, inset: isNear ? rubber : 0, offset: offset + 0.004 })
  if (isNear) {
    parts.use({ paint: 'seal' })
    for (const isInward of [false, true]) frame.forEach((spot, k) => {
      const next = (k + 1) % frame.length
      const corners = [spot, frame[next], pane[next], pane[k]].map((place) => (isInward ? turn(place, depth + 0.008) : place))
      parts.quad([corners[0], corners[1], corners[2], corners[3]])
    })
  }
  const centre = shell.place({ side, along: (hole.from + hole.to) / 2, y: (hole.low + hole.high) / 2, offset: offset - 0.006 })
  pane.forEach((spot, k) => glass.triangle([centre, spot, pane[(k + 1) % pane.length]]))
}

/** The rest of a rectangle beside its round corners */
function addCorners({ parts, shell, side, hole, radius, steps, offset, isInward }: { parts: TramParts; shell: TramShell; side: number; hole: Cell; radius: number; steps: number; offset: number; isInward: boolean }) {
  const line = draw({ shell, side, hole, radius, steps, inset: 0, offset })
  for (let corner = 0; corner < 4; corner++) {
    const own = line.slice(corner * (steps + 1), (corner + 1) * (steps + 1))
    const tip = shell.place({ side, along: corner === 0 || corner === 3 ? hole.to : hole.from, y: corner < 2 ? hole.high : hole.low, offset })
    const places = [tip, ...own].map((place) => (isInward ? turn(place, 0) : place))
    for (let k = 2; k < places.length; k++) parts.triangle([places[0], places[k - 1], places[k]])
  }
}

function draw({ shell, side, hole, radius, steps, inset, offset }: { shell: TramShell; side: number; hole: Cell; radius: number; steps: number; inset: number; offset: number }) {
  const [along, y] = [(hole.from + hole.to) / 2, (hole.low + hole.high) / 2]
  return roundOutline({ width: hole.to - hole.from - inset * 2, height: hole.high - hole.low - inset * 2, radius: Math.max(radius - inset, 0.01), steps }).map((spot) => shell.place({ side, along: along + spot.x, y: y + spot.y, offset }))
}

/** The same place seen from inside, moved inwards */
function turn({ position, normal }: Place, depth: number): Place {
  return { position: position.clone().addScaledVector(normal, -depth), normal: normal.clone().negate() }
}
