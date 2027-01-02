import type { TownHole } from './town-job'

const steps = 10

/** Edge of an opening from its lower left corner over the head to the lower right one */
export function traceHole({ rect: [u0, u1, y0, y1], rise }: Pick<TownHole, 'rect' | 'rise'>): number[][] {
  if (!rise) return [[u0, y0], [u0, y1], [u1, y1], [u1, y0]]
  const half = (u1 - u0) / 2
  const radius = (half * half + rise * rise) / (2 * rise)
  const arch = Array.from({ length: steps + 1 }, (_, i) => {
    const across = ((i / steps) * 2 - 1) * half
    return [u0 + half + across, y1 - radius + Math.sqrt(Math.max(radius * radius - across * across, 0))]
  })
  return [[u0, y0], ...arch, [u1, y0]]
}
