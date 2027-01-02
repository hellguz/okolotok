import type { LedgeSnow } from './ledge-snow'

/** A line of points along the edge of a heap: on the near side of its top or the far one, metres in and out per metre of snow, share of its height, and how far its surface leans out and faces up */
export interface HeapLine { isFar: boolean; inward: number; rise: number; lean: number; up: number }

/** Lines from the front of a top to its back and from its left end to its right one, and the triangles between them */
export interface HeapShape { lines: HeapLine[]; columns: HeapLine[]; indices: number[] }

/** Metres of snow and of width from which a heap gets the finer shape */
const grand = { snow: 0.06, width: 0.14 }
/** Metres of snow, and of it per metre of width, from which a narrow cap bulges over its edge, and the height up to which a walker sees that */
const slender = { snow: 0.04, steep: 0.8, high: 3.6 }

const [foot, belly, shoulder, brow, crest] = [[-0.02, 0, 1, 0.12], [-0.12, 0.38, 0.92, 0.4], [0.1, 0.78, 0.64, 0.77], [0.28, 0.94, 0.36, 0.94], [0.5, 1, 0.12, 1]].map(([inward, rise, lean, up]): HeapLine => ({ isFar: false, inward, rise, lean, up }))
/** All of the round edge of a small heap */
const slope: HeapLine = { isFar: false, inward: 0.1, rise: 0.88, lean: 0.62, up: 0.79 }
/** Where snow touches the wall */
const back: HeapLine = { isFar: true, inward: 0, rise: 1.04, lean: 0, up: 1 }
const fine = [foot, belly, brow, ...turn([foot, belly, brow])]
const coarse = [foot, slope, ...turn([foot, slope])]

const shapes = {
  grand: { flush: createShape({ lines: [foot, belly, shoulder, crest, back], columns: fine }), free: createShape({ lines: fine, columns: fine }) },
  slender: { flush: createShape({ lines: [foot, belly, crest, back], columns: coarse }), free: createShape({ lines: [foot, belly, crest, ...turn([foot, belly])], columns: coarse }) },
  small: { flush: createShape({ lines: [foot, slope, back], columns: coarse }), free: createShape({ lines: coarse, columns: coarse }) },
}

/** 12 or 18 triangles for the many thin heaps on rails and sills, 18 or 24 for caps higher than their rail, 40 or 50 where a walker sees the outline; none behind a heap that touches its wall */
export function pickHeapShape({ ledge: [a, b, c], metres, above, isFlush }: LedgeSnow): HeapShape {
  const width = Math.min(a.distanceTo(b), b.distanceTo(c))
  const isSlender = metres > slender.snow && metres > width * slender.steep && above < slender.high
  const size = metres > grand.snow && width > grand.width ? 'grand' : isSlender ? 'slender' : 'small'
  return shapes[size][isFlush ? 'flush' : 'free']
}

/** The same edge on the far side */
function turn(rim: HeapLine[]) {
  return rim.map((line) => ({ ...line, isFar: true })).reverse()
}

function createShape({ lines, columns }: { lines: HeapLine[]; columns: HeapLine[] }): HeapShape {
  const wide = columns.length
  const indices = lines.slice(1).flatMap((_, r) => columns.slice(1).flatMap((_, k) => {
    const v = r * wide + k
    return [v, v + 1, v + wide + 1, v, v + wide + 1, v + wide]
  }))
  return { lines, columns, indices }
}
