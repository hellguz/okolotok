import type { CarFace } from '../geometry/vehicle-body'
import { drawHeadlamp, drawHeadlampSide } from './draw-headlamp'
import type { PaintSheet, Point } from './paint-sheet'
import { box, oval, rounded, seam, steps, type VehicleDrawing } from './vehicle-drawing'
import { vehicleFinishes as finishes } from './vehicle-finishes'

/** A lamp is drawn unrolled: across runs from the car's middle to the corner and on along the wing */
interface Unrolled { sheet: PaintSheet; place: (points: Point[]) => Point[]; inner: number; edge: number; reach: number; low: number; span: number }

/** Headlamp of a passenger car, from the front or around the corner on the side */
export function drawCarHeadlamp({ sheet, shape, isSide }: VehicleDrawing & { isSide: boolean }) {
  const { face = 'slot', lamps } = shape.body
  if (face === 'slot') return isSide ? drawHeadlampSide({ sheet, shape }) : drawHeadlamp({ sheet, shape })
  const { inner, reach, low, high } = lamps.front
  const { x, z } = shape.seamAt({ isFront: true, y: (low + high) / 2 })
  const place = (points: Point[]) => (isSide ? points.map(([across, y]): Point => [x + z - across, y]) : points)
  drawings[face]({ sheet, place, inner, edge: z, reach, low, span: high - low })
}

const drawings: Record<Exclude<CarFace, 'slot'>, (lamp: Unrolled) => void> = { slim: drawSwept, bars: drawSplit, mesh: drawBlock, round: drawDrop, square: drawPair }

/** Pointed towards the middle, swept back along the wing, light along the upper edge */
function drawSwept({ sheet, place, inner, edge, reach, low, span }: Unrolled) {
  const tip = edge + reach
  const upper: Point[] = [[inner, low + span * 0.3], [inner + 0.12, low + span * 0.62], [edge, low + span * 0.95], [edge + reach * 0.5, low + span * 1.08], [tip, low + span * 1.12]]
  const lamp = place([[tip, low + span * 1.12], [edge + reach * 0.45, low + span * 0.62], [edge, low + span * 0.3], [inner + 0.14, low], [inner + 0.03, low + span * 0.1], ...upper])
  sheet.fill(lamp, finishes.lampDark)
  sheet.inside(lamp, () => {
    drawProjector({ sheet, place, across: inner + (edge - inner) * 0.62, y: low + span * 0.42, radius: span * 0.24 })
    drawProjector({ sheet, place, across: edge + 0.035, y: low + span * 0.62, radius: span * 0.19 })
    sheet.line(place(upper.map(([across, y]) => [across, y - 0.014])), { width: 0.018, finish: finishes.light })
    sheet.line(place([[edge + reach * 0.45, low + span * 0.9], [tip, low + span * 1.02]]), { width: 0.03, finish: finishes.amber })
  })
  sheet.line(lamp, { ...seam, isClosed: true })
}

/** Narrow strip of light above, main lamp in its own frame below */
function drawSplit({ sheet, place, inner, edge, reach, low, span }: Unrolled) {
  const strip = place([[inner - 0.02, low + span * 0.8], [edge, low + span * 0.82], [edge + reach, low + span * 0.93], [edge + reach, low + span], [edge, low + span], [inner - 0.03, low + span * 0.98]])
  sheet.fill(strip, finishes.lampDark)
  sheet.inside(strip, () => sheet.line(place([[inner, low + span * 0.9], [edge, low + span * 0.91], [edge + reach * 0.55, low + span * 0.95]]), { width: 0.02, finish: finishes.light }))
  sheet.line(strip, { ...seam, isClosed: true })
  const block = rounded(place([[inner + 0.05, low], [edge + 0.03, low], [edge + 0.07, low + span * 0.6], [inner + 0.03, low + span * 0.6]]), 0.03)
  sheet.line(block, { width: 0.035, finish: finishes.plastic, isClosed: true })
  sheet.fill(block, finishes.lampDark)
  sheet.inside(block, () => {
    for (const share of [0.3, 0.72]) drawProjector({ sheet, place, across: inner + 0.04 + (edge - inner) * share, y: low + span * 0.3, radius: span * 0.2 })
  })
}

/** Upright rectangle with clear glass, a hook of light and an amber corner */
function drawBlock({ sheet, place, inner, edge, reach, low, span }: Unrolled) {
  const lamp = rounded(place([[inner + 0.02, low], [edge + reach * 0.4, low + span * 0.08], [edge + reach, low + span * 0.72], [edge + reach * 0.9, low + span], [inner, low + span * 0.94]]), 0.02)
  sheet.fill(lamp, finishes.housing)
  sheet.inside(lamp, () => {
    const [from, to] = [inner + 0.05, edge + 0.01]
    sheet.fill(place(box(from, low + span * 0.26, to, low + span * 0.88)), finishes.trim)
    sheet.fill(rounded(place(box(from + 0.01, low + span * 0.32, to - 0.01, low + span * 0.82)), 0.015), finishes.reflector)
    sheet.fill(place(oval((from + to) / 2, low + span * 0.57, span * 0.13, span * 0.13)), finishes.lens)
    sheet.line(place([[inner + 0.016, low + span], [inner + 0.03, low + 0.016], [edge + 0.02, low + 0.022]]), { width: 0.024, finish: finishes.light })
    sheet.fill(place(box(edge + reach * 0.35, low, edge + reach, low + span)), finishes.amber)
  })
  sheet.line(lamp, { ...seam, isClosed: true })
}

/** Large leaning drop with one round lamp and a ring of light */
function drawDrop({ sheet, place, inner, edge, reach, low, span }: Unrolled) {
  const [middle, half] = [(inner + edge + reach) / 2, (edge + reach - inner) / 2]
  const lamp = place(steps(40).slice(0, 40).map((t): Point => {
    const [cos, sin] = [Math.cos(t * Math.PI * 2), Math.sin(t * Math.PI * 2)]
    // the far end is narrower and lies higher
    return [middle + cos * half, low + span * (0.44 + cos * 0.16 + sin * (0.4 - cos * 0.17))]
  }))
  sheet.fill(lamp, finishes.housing)
  sheet.inside(lamp, () => {
    const [across, y] = [inner + half * 0.62, low + span * 0.4]
    sheet.fill(place(oval(across, y, span * 0.37, span * 0.37)), finishes.trim)
    sheet.line(place(oval(across, y, span * 0.31, span * 0.31)), { width: 0.018, finish: finishes.light, isClosed: true })
    sheet.fill(place(oval(across, y, span * 0.23, span * 0.23)), finishes.reflector)
    sheet.fill(place(oval(across, y, span * 0.1, span * 0.1)), finishes.lens)
    sheet.fill(place(oval(inner + half * 1.45, low + span * 0.6, span * 0.13, span * 0.13)), finishes.amber)
  })
  sheet.line(lamp, { ...seam, isClosed: true })
}

/** Two round lamps in a black field, the turn signal around the corner */
function drawPair({ sheet, place, inner, edge, reach, low, span }: Unrolled) {
  sheet.fill(place(box(inner, low, edge - 0.01, low + span)), finishes.lampDark)
  const radius = Math.min(span * 0.43, (edge - inner) * 0.235)
  for (const share of [0.27, 0.74]) {
    const across = inner + (edge - inner) * share
    sheet.fill(place(oval(across, low + span / 2, radius * 1.12, radius * 1.12)), finishes.chrome)
    sheet.fill(place(oval(across, low + span / 2, radius, radius)), finishes.reflector)
    sheet.fill(place(oval(across, low + span / 2, radius * 0.32, radius * 0.32)), finishes.lens)
  }
  const corner = place(box(edge - 0.01, low + span * 0.1, edge + reach, low + span * 0.9))
  sheet.fill(corner, finishes.amber)
  sheet.line(corner, { ...seam, isClosed: true })
}

function drawProjector({ sheet, place, across, y, radius }: Pick<Unrolled, 'sheet' | 'place'> & { across: number; y: number; radius: number }) {
  sheet.fill(place(oval(across, y, radius * 1.25, radius * 1.25)), finishes.trim)
  sheet.fill(place(oval(across, y, radius * 1.1, radius * 1.1)), finishes.black)
  sheet.fill(place(oval(across, y, radius * 0.86, radius * 0.86)), { ...finishes.lens, colour: '#5d676e' })
}
