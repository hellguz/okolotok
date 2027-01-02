import { box, type VehicleDrawing } from './vehicle-drawing'
import { vehicleFinishes as finishes } from './vehicle-finishes'

/** Bright bar across the whole width with a rubber strip; the side shows its ends as far as the wheel openings */
export function drawSteelBumper({ sheet, shape: { body } }: VehicleDrawing, { from, to, top }: { from: number; to: number; top: number }) {
  if (!body.hasSteelBumpers) return
  sheet.fill(box(from, top - 0.125, to, top - 0.012), finishes.chrome)
  sheet.fill(box(from, top - 0.085, to, top - 0.05), finishes.rubber)
}
