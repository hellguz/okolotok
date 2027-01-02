/** What a mark on a wall looks like: single threads, several, a wide run and a run from one source; soot below a ledge and round a spot; a repair and a crack; and strips along an edge or the ground */
export type MarkKind = 'threads' | 'cluster' | 'curtain' | 'tongue' | 'veil' | 'cloud' | 'patch' | 'crack' | 'fringe' | 'tide' | 'splashes' | 'growth'

/** Part of weathering.jpg by its first corner and its size, negative when mirrored; channel 0 is red, 1 is green */
export interface MarkShape { place: number[]; channel: number }

interface Cells { channel: number; first: [number, number]; size: [number, number]; count: number }

/** Where scripts/bake-weathering.py draws them, in shares of the picture */
const cells = {
  threads: { channel: 0, first: [0, 0], size: [1 / 8, 1 / 4], count: 8 },
  cluster: { channel: 0, first: [0, 1 / 4], size: [1 / 8, 1 / 4], count: 8 },
  curtain: { channel: 0, first: [0, 1 / 2], size: [1 / 8, 1 / 4], count: 8 },
  tongue: { channel: 0, first: [0, 3 / 4], size: [1 / 8, 1 / 4], count: 8 },
  veil: { channel: 1, first: [0, 0], size: [1 / 4, 1 / 4], count: 2 },
  cloud: { channel: 1, first: [1 / 2, 0], size: [1 / 4, 1 / 4], count: 2 },
  patch: { channel: 1, first: [0, 1 / 4], size: [1 / 4, 1 / 4], count: 2 },
  crack: { channel: 1, first: [1 / 2, 1 / 4], size: [1 / 8, 1 / 4], count: 4 },
} satisfies Partial<Record<MarkKind, Cells>>
/** Strips go round the whole width: top edge in the picture and height */
const strips = { fringe: 1 / 2, tide: 5 / 8, splashes: 3 / 4, growth: 7 / 8 } satisfies Partial<Record<MarkKind, number>>
const stripHeight = 1 / 8
/** Metres of wall for one round of a strip */
const stripLength = 9

/** One of the drawn shapes, picked and mirrored by a value from 0 to 1; a strip starts anywhere, or at a given place in metres to go on seamlessly; width is in metres */
export function pickMarkShape({ kind, chance, width, start = chance * 97 }: { kind: MarkKind; chance: number; width: number; start?: number }): MarkShape {
  if (kind === 'fringe' || kind === 'tide' || kind === 'splashes' || kind === 'growth') return { channel: 1, place: [(start / stripLength) % 1, strips[kind], width / stripLength, stripHeight] }
  const { channel, first: [x, y], size: [wide, tall], count } = cells[kind]
  const turn = Math.min(Math.floor(chance * count * 2), count * 2 - 1)
  const left = x + Math.floor(turn / 2) * wide
  return { channel, place: turn % 2 ? [left + wide, y, -wide, tall] : [left, y, wide, tall] }
}
