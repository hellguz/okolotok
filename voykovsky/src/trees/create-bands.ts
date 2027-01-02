import place from 'place-data'
import { config } from '../config'

/** Distances in metres over which a detail level comes in and goes out, leaf by leaf */
export interface Band { from: number; full: number; leave: number; gone: number }

/** Numbers of the bands inside the nearest level: leaf cards with their fold, flat ones from config.trees.flatFrom on, and half as many larger ones from config.trees.closeFrom on, where simpler wood takes over from the fine wood too */
export const leafBands = { folded: 5, flat: 6, close: 7, fineWood: 8 }

/** Detail levels overlap by this share of their distance on both sides */
const overlap = 0.1

/** For levels without a neighbour on one side, and for shadow casters */
export const everywhere: Band = { from: -2, full: -1, leave: 9000, gone: 9001 }

/** For a level that is switched off */
const nowhere: Band = { from: 9002, full: 9003, leave: 9004, gone: 9005 }

/** Each level goes out while the next one comes in; scale brings all of them nearer, for pictures with fewer pixels. After the five levels come the parts of the nearest one, see leafBands */
export function createBands({ scale = 1, flatFrom = config.trees.flatFrom, closeFrom = config.trees.closeFrom }: { scale?: number; flatFrom?: number; closeFrom?: number } = {}): Band[] {
  const { near: usual, farShares } = config.trees
  const [middle, far, distant] = [config.trees.middle, config.trees.far, config.trees.distant].map((edge, i) => edge * farShares[i])
  const near = usual * (place.finestTrees ?? 1)
  const isClose = closeFrom > 0 && closeFrom < near
  const fine = isClose ? closeFrom : near
  const [first, second, third, fourth, flat, close] = [near, middle, far, distant, Math.min(flatFrom, fine), fine].map((edge) => ({ start: edge * scale * (1 - overlap), end: edge * scale * (1 + overlap) }))
  const nearest = { ...everywhere, leave: first.start, gone: first.end }
  const isFlat = flatFrom > 0 && flatFrom < fine
  return [
    nearest,
    { from: first.start, full: first.end, leave: second.start, gone: second.end },
    { from: second.start, full: second.end, leave: third.start, gone: third.end },
    { from: third.start, full: third.end, leave: fourth.start, gone: fourth.end },
    { ...everywhere, from: fourth.start, full: fourth.end },
    isFlat ? { ...everywhere, leave: flat.start, gone: flat.end } : { ...everywhere, leave: close.start, gone: close.end },
    isFlat ? { from: flat.start, full: flat.end, leave: close.start, gone: close.end } : { ...nowhere },
    isClose ? { from: close.start, full: close.end, leave: first.start, gone: first.end } : { ...nowhere },
    { ...everywhere, leave: close.start, gone: close.end },
  ]
}
