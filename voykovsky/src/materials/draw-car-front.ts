import { drawCarGrille } from './draw-car-grille'
import { drawCarHeadlamp } from './draw-car-headlamp'
import { drawSteelBumper } from './draw-steel-bumper'
import { drawWindscreen } from './draw-windscreen'
import { box, rounded, type VehicleDrawing } from './vehicle-drawing'
import { vehicleFinishes as finishes } from './vehicle-finishes'

/** Front of a passenger car: painted bumper with the openings and lamps of its face */
export function drawCarFront({ sheet, shape }: VehicleDrawing) {
  const { rows, plates } = shape.body
  const bottom = rows[0][0]
  sheet.fill([[-0.03, bottom - 0.05], [1.1, bottom - 0.05], [1.1, bottom + 0.045], [0.5, bottom + 0.035], [-0.03, bottom + 0.035]], finishes.plastic)
  drawCarGrille({ sheet, shape })
  drawSteelBumper({ sheet, shape }, { from: -0.03, to: 1.1, top: shape.body.bumper.front })
  sheet.fill(rounded(box(-0.4, plates.front - 0.066, 0.272, plates.front + 0.066), 0.01), finishes.plastic)
  drawCarHeadlamp({ sheet, shape, isSide: false })
  drawWindscreen({ sheet, shape })
}
