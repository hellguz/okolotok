import type { CarTail } from '../geometry/vehicle-body'
import type { PaintSheet, Point } from './paint-sheet'
import { seam, steps, type VehicleDrawing } from './vehicle-drawing'
import { vehicleFinishes as finishes } from './vehicle-finishes'

interface TailLamp { outline: Point[]; light: Point[]; pale: [Point, Point] }

/** Tail lamp of a passenger car from behind: dark red cover, bright hook of light, pale strip */
export function drawTailLamp({ sheet, shape }: VehicleDrawing) {
  drawLamp(sheet, behind[shape.body.tail ?? 'block'](shape))
}

/** The part of it that wraps around the corner */
export function drawTailLampSide({ sheet, shape }: VehicleDrawing) {
  drawLamp(sheet, beside[shape.body.tail ?? 'block'](shape))
}

const behind: Record<CarTail, (shape: VehicleDrawing['shape']) => TailLamp> = { block: blockBehind, wedge: wedgeBehind, pillar: (shape) => pillar({ shape, isSide: false }) }
const beside: Record<CarTail, (shape: VehicleDrawing['shape']) => TailLamp> = { block: blockBeside, wedge: blockBeside, pillar: (shape) => pillar({ shape, isSide: true }) }

function drawLamp(sheet: PaintSheet, { outline, light, pale }: TailLamp) {
  sheet.fill(outline, finishes.red)
  sheet.inside(outline, () => {
    sheet.line(pale, { width: 0.03, finish: { ...finishes.lens, colour: '#8d8f8f' } })
    sheet.line(light, { width: 0.014, finish: finishes.redLight })
  })
  sheet.line(outline, { ...seam, isClosed: true })
}

function blockBehind({ body }: VehicleDrawing['shape']): TailLamp {
  const { inner, low, high } = body.lamps.rear
  const middle = low + (high - low) * 0.4
  return {
    outline: [[inner + 0.03, low], [1.1, low], [1.1, high], [inner + 0.045, high], [inner, high - 0.04]],
    light: [[1.1, high - 0.03], [inner + 0.06, high - 0.03], [inner + 0.045, middle + 0.025], [1.1, middle + 0.025]],
    pale: [[inner, middle - 0.015], [1.1, middle - 0.015]],
  }
}

/** Runs out to a narrow end on the tailgate */
function wedgeBehind({ body }: VehicleDrawing['shape']): TailLamp {
  const { inner, low, high } = body.lamps.rear
  const middle = low + (high - low) * 0.4
  return {
    outline: [[inner + 0.24, low], [1.1, low], [1.1, high], [inner + 0.02, high - 0.03], [inner, high - 0.075]],
    light: [[1.1, high - 0.035], [inner + 0.03, high - 0.055]],
    pale: [[inner + 0.22, middle - 0.015], [1.1, middle - 0.015]],
  }
}

function blockBeside(shape: VehicleDrawing['shape']): TailLamp {
  const { reach, low, high } = shape.body.lamps.rear
  const corner = shape.seamAt({ isFront: false, y: (low + high) / 2 }).x
  const [tail, tip] = [-shape.body.length / 2 - 0.1, corner + reach]
  const middle = low + (high - low) * 0.4
  return {
    outline: [[tail, low], [corner, low], [tip - 0.03, high - 0.05], [tip, high - 0.012], [tip - 0.02, high], [tail, high]],
    light: [[tail, high - 0.03], [tip - 0.04, high - 0.03]],
    pale: [[tail, middle - 0.015], [corner + 0.03, middle - 0.015]],
  }
}

/** Upright lamp that follows the leaning corner of the body */
function pillar({ shape, isSide }: { shape: VehicleDrawing['shape']; isSide: boolean }): TailLamp {
  const { inner, reach, low, high } = shape.body.lamps.rear
  const heights = steps(8).map((t) => low + (high - low) * t)
  const corners = heights.map((y) => ({ y, ...cornerAt({ shape, y }) }))
  // the lower end is wider than the upper one
  const edge = corners.map(({ x, z, y }, i): Point => (isSide ? [x + reach * (1.15 - i * 0.05), y] : [z - inner * (1.1 - i * 0.025), y]))
  const outer = corners.map(({ x, z, y }): Point => [isSide ? x - 0.2 : z + 0.2, y])
  const [from, to] = [edge[2], outer[2]]
  return { outline: [...edge, ...outer.toReversed()], light: corners.slice(3, 8).map(({ x, z, y }): Point => [isSide ? x + reach * 0.35 : z - inner * 0.45, y]), pale: [from, to] }
}

function cornerAt({ shape, y }: { shape: VehicleDrawing['shape']; y: number }) {
  const { x, z } = shape.seamAt({ isFront: false, y })
  return { x, z }
}
