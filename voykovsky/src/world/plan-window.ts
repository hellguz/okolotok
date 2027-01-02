import { scatter } from './scatter'

export type WindowType = 'casement' | 'ribbon' | 'stairwell' | 'shopfront' | 'balcony' | 'door' | 'plain' | 'tall'
/** Newer white or brown plastic, older painted wood, or thin steel and aluminium */
export type WindowAge = 'white' | 'brown' | 'wood' | 'steel'

/** One pane or panel: u0, u1, y0, y1 from the lower left corner of the window */
export interface WindowCell {
  rect: number[]
  /** Has a frame of its own, because it opens */
  isSash: boolean
  /** Solid lower part of a balcony door */
  isPanel: boolean
  /** How far the top stands inwards, in metres */
  lean: number
}

interface Request { type: WindowType; age: WindowAge; width: number; height: number; seed: number; panes?: [number, number]; cells?: number[][] }

const vent = 0.36

/** Divisions seen on photos of the area: a narrow and a wide part, a short transom, old small-paned sashes, ribbons with tilted vents */
export function planWindow(request: Request): WindowCell[] {
  const { type, age, width, height, panes, cells } = request
  if (cells) return cells.map((part) => cell(part, request, true))
  // a photo shows how many there are; in balcony glazing every second one opens
  if (panes) return grid({ columns: even(panes[0]), rows: even(panes[1]) }, request).map((part, i) => ({ ...part, isSash: type === 'balcony' ? i % 2 === 1 : part.isSash }))
  if (type === 'ribbon') return planRibbon(request)
  if (type === 'stairwell') return grid({ columns: even(width > 0.8 ? 2 : 1), rows: even(height > 1.2 ? 3 : 2) }, request)
  if (type === 'shopfront') return grid({ columns: even(Math.max(Math.round(width / 1.45), 1)), rows: height > 2.6 ? [0, Math.min(2.15 / height, 0.8), 1] : [0, 1] }, request)
  if (type === 'plain') return grid({ columns: even(Math.max(Math.round(width / 1.05), 1)), rows: even(Math.max(Math.round(height / 1.6), 1)) }, request)
  if (type === 'balcony') return planBalcony(request)
  if (type === 'door') return planGlassDoor(request)
  if (type === 'tall') return grid({ columns: [0, 0.38, 1], rows: [0, 0.69, 1] }, request)
  if (height > 2.05 && width > 1.1) return planBalconyDoor(request)
  return age === 'wood' ? planOldWindow(request) : planNewWindow(request)
}

function planNewWindow(request: Request) {
  const { width, height, seed } = request
  const style = scatter(seed, 1)
  const isFlipped = scatter(seed, 2) < 0.5
  const transom = 1 - Math.min(vent / height, 0.3)
  if (width < 0.85) return [cell([0, 1, 0, 1], request, true)]
  if (width > 1.85) {
    const [a, b] = style < 0.5 ? [0.29, 0.71] : [1 / 3, 2 / 3]
    return [cell([0, a, 0, 1], request, isFlipped), cell([a, b, 0, 1], request, style > 0.7), cell([b, 1, 0, 1], request, !isFlipped)]
  }
  const split = style < 0.45 ? 0.37 : 0.5
  const parts = [cell([0, split, 0, 1], request, style > 0.8), cell([split, 1, 0, 1], request, true)]
  if (style > 0.45 && style < 0.75) parts.splice(0, 1, cell([0, split, 0, transom], request, false), cell([0, split, transom, 1], request, true))
  return isFlipped ? parts.map((part) => ({ ...part, rect: [width - part.rect[1], width - part.rect[0], part.rect[2], part.rect[3]] })) : parts
}

/** Two or three sashes with a small vent on top of one, or small panes throughout */
function planOldWindow(request: Request) {
  const { width, height, seed } = request
  const count = width < 0.85 ? 1 : width > 1.85 ? 3 : 2
  if (scatter(seed, 3) < 0.25) return grid({ columns: even(count), rows: even(3) }, request)
  const top = 1 - Math.min(0.42 / height, 0.32)
  const vented = scatter(seed, 4) < 0.5 ? 0 : count - 1
  return Array.from({ length: count }).flatMap((_, i) => {
    const [a, b] = [i / count, (i + 1) / count]
    return i === vented ? [cell([a, b, 0, top], request, true), cell([a, b, top, 1], request, true)] : [cell([a, b, 0, 1], request, true)]
  })
}

/** Window and door side by side */
function planBalconyDoor(request: Request) {
  const { width, height, seed } = request
  const door = 0.72 / width
  const [rail, sill] = [0.55 / height, 0.8 / height]
  const isLeft = scatter(seed, 5) < 0.5
  const [a, b] = isLeft ? [0, door] : [1 - door, 1]
  const [c, d] = isLeft ? [door, 1] : [0, 1 - door]
  return [panel([a, b, 0, rail], request), cell([a, b, rail, 1], request, true), panel([c, d, 0, sill], request), cell([c, d, sill, 1], request, false)]
}

function panel(rect: number[], request: Request): WindowCell {
  return { ...cell(rect, request, false), isPanel: true }
}

/** One or two glazed leaves with a kick plate, and a transom above */
function planGlassDoor(request: Request) {
  const { width, height } = request
  const columns = even(width > 1.3 ? 2 : 1)
  const [kick, lintel] = [0.28 / height, height > 2.5 ? 2.15 / height : 1]
  return columns.slice(1).flatMap((b, i) => [panel([columns[i], b, 0, kick], request), cell([columns[i], b, kick, lintel], request, false), ...(lintel < 1 ? [cell([columns[i], b, lintel, 1], request, false)] : [])])
}

function planRibbon(request: Request) {
  const { width } = request
  const count = Math.max(Math.round(width / 0.95), 1)
  return Array.from({ length: count }, (_, i) => cell([i / count, (i + 1) / count, 0, 1], request, i % 2 === 1))
}

/** Every household has glazed its balcony in its own way */
function planBalcony(request: Request) {
  const { width, height, seed } = request
  const style = scatter(seed, 6)
  if (style < 0.35) return grid({ columns: even(Math.max(Math.round(width / 0.72), 1)), rows: [0, 1] }, request).map((part, i) => ({ ...part, isSash: i % 2 === 1 }))
  if (style < 0.65) return grid({ columns: even(Math.max(Math.round(width / 0.5), 1)), rows: [0, 1 - Math.min(0.4 / height, 0.3), 1] }, request)
  return grid({ columns: even(Math.max(Math.round(width / 1.1), 1)), rows: [0, 1] }, request)
}

function grid({ columns, rows }: { columns: number[]; rows: number[] }, request: Request) {
  return columns.slice(1).flatMap((b, i) => rows.slice(1).map((d, k) => cell([columns[i], b, rows[k], d], request, false)))
}

function even(count: number) {
  return Array.from({ length: count + 1 }, (_, i) => i / count)
}

/** A few of the opening parts are tilted, more of them in ribbons, whose vents are narrow */
function cell([a, b, c, d]: number[], { type, width, height, seed }: Request, isSash: boolean): WindowCell {
  const rect = [a * width, b * width, c * height, d * height]
  const isTilted = isSash && scatter(seed, 20 + a * 7 + c * 3) < (type === 'ribbon' ? 0.14 : 0.07)
  return { rect, isSash, isPanel: false, lean: isTilted ? 0.1 : 0 }
}
