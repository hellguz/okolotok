import type { Point } from './paint-sheet'
import { drawTailLamp } from './draw-car-tail-lamp'
import { drawSteelBumper } from './draw-steel-bumper'
import { box, rounded, seam, steps, type VehicleDrawing } from './vehicle-drawing'
import { vehicleFinishes as finishes } from './vehicle-finishes'

/** Tail of a passenger car with its tailgate or boot lid */
export function drawCarRear({ sheet, shape }: VehicleDrawing) {
  const { body } = shape
  const { bumper, lamps, plates, screen, blind, tail, cladding } = body
  const { inner, low, high } = lamps.rear
  const bottom = body.rows[0][0]
  const seamZ = (y: number) => shape.seamAt({ isFront: false, y }).z
  // the glass of a boot lid lies far ahead of the bumper
  const isHatch = shape.pointAt({ zone: 'tail', t: 0 }, blind.high).x + body.length / 2 < 0.6
  const isPillar = tail === 'pillar'
  // black lower part, reflectors, end of the exhaust side left closed
  sheet.fill([[-0.03, bottom - 0.05], [1.1, bottom - 0.05], [1.1, bottom + 0.05], [0.6, bottom + 0.07], [0.52, bottom + 0.15], [-0.03, bottom + 0.15]], finishes.plastic)
  if (cladding) sheet.fill([[-0.03, bottom - 0.05], [1.1, bottom - 0.05], [1.1, bottom + cladding + 0.1], [0.62, bottom + cladding + 0.1], [0.55, bottom + cladding + 0.17], [-0.03, bottom + cladding + 0.17]], finishes.plastic)
  for (const z of [0.16, 0.36]) sheet.line([[z, bottom], [z, bottom + 0.12]], { width: 0.014, finish: { ...finishes.plastic, height: 0.66 } })
  sheet.fill(rounded(box(0.56, bottom + 0.13, 0.76, bottom + 0.165), 0.01), finishes.red)
  sheet.line([[-0.03, bumper.rear + 0.01], [1.1, bumper.rear + 0.01]], seam)
  drawSteelBumper({ sheet, shape }, { from: -0.03, to: 1.1, top: bumper.rear })
  // field of the number plate
  const field = rounded([[-0.5, plates.rear - 0.075], [0.29, plates.rear - 0.075], [0.33, plates.rear + 0.085], [-0.5, plates.rear + 0.085]], 0.02)
  sheet.fill(field, { ...finishes.recess, height: 0.3 })
  sheet.line([[-0.03, plates.rear + 0.075], [0.3, plates.rear + 0.075]], { width: 0.018, finish: finishes.plasticDeep })
  drawTailLamp({ sheet, shape })
  if (isHatch) {
    const past = isPillar ? inner + 0.012 : 0.03
    const upper = steps(4).map((t): Point => {
      const y = (isPillar ? low : high + 0.04) + (blind.high - (isPillar ? low : high + 0.04)) * t
      return [seamZ(y) - past, y]
    })
    // wide lamps are split by the tailgate, narrow ones stand beside it
    const across = tail === 'wedge' ? inner + 0.2 : inner - 0.012
    const beside: Point[] = isPillar ? [] : [[across, low], [across, high]]
    sheet.line([[upper[0][0] - (isPillar ? 0.05 : 0.2), bumper.rear + 0.01], ...beside, ...upper], seam)
    sheet.line([[-0.03, blind.low - 0.1], [isPillar ? seamZ(blind.low) - inner - 0.05 : inner - 0.02, blind.low - 0.075]], { width: 0.03, finish: finishes.recess })
  } else {
    // the lid splits the lamp and opens up to the rear window
    const split = inner + 0.13
    sheet.line([[split - 0.06, bumper.rear + 0.01], [split, low], [split, high + 0.01], [split + 0.1, blind.low]], seam)
  }
  const margin = isPillar ? inner + 0.022 : isHatch ? 0.045 : 0.05
  const heights = [blind.low + 0.025, blind.low + 0.12, blind.low + 0.22, blind.high - 0.012]
  const edge = heights.map((y): Point => [seamZ(y) - margin, y])
  sheet.fill([[-0.03, heights[0] - 0.012], ...edge, [-0.03, heights[3]]], finishes.printed)
  const pane = edge.map(([z, y], i): Point => [z - 0.05, y + [0.035, 0, 0, -0.03][i]])
  sheet.fill([[-0.03, pane[0][1]], ...pane, [-0.03, pane[3][1]]], finishes.glass)
  if (!isHatch) return sheet.fill(box(-0.2, pane[3][1] - 0.012, 0.13, pane[3][1] + 0.012), finishes.redDark)
  sheet.line([[-0.03, heights[0] + 0.02], [0.32, heights[0] + 0.045]], { width: 0.012, finish: { ...finishes.black, height: 0.6 } })
  sheet.fill(box(-0.2, screen.top - 0.018, 0.17, screen.top - 0.003), finishes.red)
}
