import { Vector3 } from 'three/webgpu'
import type { TramParts } from './tram-parts'
import type { TramShell } from './tram-shell'

/** Bar along the outside of a tram that stands out by depth: bumper, gutter or the frame below a windscreen, on which snow comes to lie */
export function addShellLedge({ parts, shell, side, from, to, low, high, depth, count }: { parts: TramParts; shell: TramShell; side: number; from: number; to: number; low: number; high: number; depth: number; count: number }) {
  const [up, down] = [new Vector3(0, 1, 0), new Vector3(0, -1, 0)]
  const edge = Math.min((high - low) * 0.2, depth * 0.3)
  const rows = Array.from({ length: count + 1 }, (_, i) => {
    const along = from + ((to - from) * i) / count
    const [bottom, top] = [low, high].map((y) => shell.place({ side, along, y }))
    const level = bottom.normal.clone().setY(0).normalize()
    return {
      face: [bottom.position.clone().addScaledVector(level, depth), top.position.clone().addScaledVector(level, depth).setY(high - edge)].map((position) => ({ position, normal: level })),
      top: [top.position.clone().addScaledVector(level, depth).setY(high - edge), top.position.clone().addScaledVector(level, depth - edge), top.position].map((position) => ({ position, normal: up })),
      bottom: [bottom.position.clone().addScaledVector(level, depth), bottom.position].map((position) => ({ position, normal: down })),
    }
  })
  for (let i = 1; i <= count; i++) {
    const [a, b] = [rows[i - 1], rows[i]]
    parts.quad([a.face[0], b.face[0], b.face[1], a.face[1]])
    for (const k of [0, 1]) parts.quad([a.top[k], b.top[k], b.top[k + 1], a.top[k + 1]])
    parts.quad([a.bottom[0], b.bottom[0], b.bottom[1], a.bottom[1]])
  }
}
