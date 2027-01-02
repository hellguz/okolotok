import type { Point } from './paint-sheet'
import { oval, seam, type VehicleDrawing } from './vehicle-drawing'
import { vehicleFinishes as finishes } from './vehicle-finishes'

/** Slim dark lamp seen from the front: projector, bright strip along the lower edge, rising towards the corner */
export function drawHeadlamp({ sheet, shape }: VehicleDrawing) {
  const { inner, low, high } = shape.body.lamps.front
  const { rise, edge } = measure(shape)
  const lamp: Point[] = [[inner + 0.03, low], [edge, low + rise * 0.6], [1.1, low + rise * 0.6], [1.1, high], [edge, high], [inner, high - rise], [inner - 0.012, low + 0.03]]
  sheet.fill(lamp, finishes.lampDark)
  sheet.inside(lamp, () => {
    const radius = (high - low - rise * 0.6) * 0.29
    const [near, far] = [inner + (edge - inner) * 0.36, inner + (edge - inner) * 0.76]
    for (const [z, size] of [[near, 1], [far, 0.86]]) {
      const y = (low + high) / 2 + rise * ((z - inner) / (edge - inner) * 0.8 - 0.32)
      sheet.fill(oval(z, y, radius * size * 1.25, radius * size * 1.25), finishes.trim)
      sheet.fill(oval(z, y, radius * size * 1.1, radius * size * 1.1), finishes.black)
      sheet.fill(oval(z, y, radius * size * 0.86, radius * size * 0.86), { ...finishes.lens, colour: '#5d676e' })
    }
    sheet.line([[inner, low + 0.013], [inner + 0.03, low + 0.013], [edge, low + rise * 0.6 + 0.013], [1.1, low + rise * 0.6 + 0.013]], { width: 0.02, finish: finishes.light })
  })
  sheet.line(lamp, { ...seam, isClosed: true })
}

/** The same lamp around the corner, running out to a point on the wing */
export function drawHeadlampSide({ sheet, shape }: VehicleDrawing) {
  const { reach, low, high } = shape.body.lamps.front
  const { rise, corner } = measure(shape)
  const [head, foot] = [shape.body.length / 2 + 0.1, low + rise * 0.6]
  const tip = corner - reach
  const lamp: Point[] = [[head, foot], [corner, foot], [tip + 0.02, high - 0.025], [tip, high - 0.004], [tip + 0.03, high], [head, high]]
  sheet.fill(lamp, finishes.lampDark)
  sheet.inside(lamp, () => {
    sheet.line([[head, foot + 0.013], [corner, foot + 0.013], [corner - reach * 0.55, foot + 0.013 + (high - foot) * 0.5]], { width: 0.02, finish: finishes.light })
    sheet.line([[corner - reach * 0.6, high - 0.02], [corner - reach * 0.05, high - 0.02]], { width: 0.016, finish: finishes.amber })
  })
  sheet.line(lamp, { ...seam, isClosed: true })
}

function measure(shape: VehicleDrawing['shape']) {
  const { low, high } = shape.body.lamps.front
  const { x, z } = shape.seamAt({ isFront: true, y: (low + high) / 2 })
  return { rise: (high - low) * 0.38, edge: z, corner: x }
}
