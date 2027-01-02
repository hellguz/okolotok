import { Vector3 } from 'three/webgpu'
import type { TramKit } from './tram-kit'
import type { PaintName } from './tram-paints'
import type { TramShell } from './tram-shell'

interface Options { kit: TramKit; shell: TramShell; side: number; wall: { from: number; to: number }; low: number; high: number; paint: PaintName; arches: number[]; cut: { low: number; high: number; top: number } }

const rows = 3

/** Lower part of a side with slanted cut-outs for the wheels; cut holds their half length below and above and the height of their upper edge */
export function addTramSkirt({ kit: { parts }, shell, side, wall, low, high, paint, arches, cut }: Options) {
  const corners = arches.flatMap((arch) => [-cut.low, -cut.high, cut.high, cut.low].map((x) => arch + x))
  const cuts = [wall.from, ...corners, wall.to].filter((x) => x >= wall.from && x <= wall.to).sort((a, b) => a - b)
  for (let i = 1; i < cuts.length; i++) {
    const [from, to] = [cuts[i - 1], cuts[i]]
    if (to - from < 0.001) continue
    const [first, second] = [from, to].map((along) => {
      const rise = Math.max(...arches.map((arch) => Math.min(Math.max((cut.low - Math.abs(along - arch)) / (cut.low - cut.high), 0), 1)), 0)
      const bottom = low + (cut.top - low) * rise
      return Array.from({ length: rows + 1 }, (_, k) => shell.place({ side, along, y: bottom + ((high - bottom) * k) / rows }))
    })
    parts.use({ paint })
    for (let k = 1; k <= rows; k++) parts.quad([first[k - 1], second[k - 1], second[k], first[k]])
    // lower edge, so that the skirt has some thickness
    parts.use({ paint: 'under' })
    const inner = [first[0], second[0]].map(({ position }) => position.clone().add(new Vector3(0, 0, -side * 0.05)))
    parts.flat({ corners: [first[0].position, second[0].position, inner[1], inner[0]], normal: new Vector3(0, -1, 0) })
  }
}
