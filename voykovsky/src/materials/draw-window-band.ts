import type { Outline } from '../geometry/vehicle-body'
import { rounded, type VehicleDrawing } from './vehicle-drawing'
import { vehicleFinishes as finishes } from './vehicle-finishes'

/** All side windows in one glossy dark band, as bonded or framed glass looks from outside */
export function drawWindowBand({ sheet, shape: { body } }: VehicleDrawing) {
  const { door, middle, rear, quarter } = body.panes
  const isCar = body.kind === 'car'
  const band: Outline = [door[0], door[1], middle[0], middle[1], rear[0], rear[1], ...rear.slice(2), middle[2], middle[3], door[2], door[3]]
  sheet.line(band, { width: isCar ? 0.052 : 0.07, finish: isCar ? finishes.brightTrim : finishes.gap, isClosed: true })
  sheet.line(band, { width: isCar ? 0.03 : 0.055, finish: finishes.printed, isClosed: true })
  sheet.fill(band, finishes.printed)
  for (const pane of [door, middle, rear]) sheet.fill(rounded(pane, isCar ? 0.025 : 0.05), finishes.glass)
  sheet.inside(door, () => {
    // fixed quarter light and the black corner that carries the mirror
    if (!isCar) sheet.line([[quarter, door[0][1] - 0.02], [quarter - 0.05, door[2][1] + 0.03]], { width: 0.034, finish: finishes.trim })
    const [x, y] = door[0]
    const reach = isCar ? 0.17 : 0.1
    sheet.fill([[x - reach, y - 0.05], [x + 0.2, y - 0.05], [x + 0.2, y + 0.3], [x - reach - 0.02, y + 0.3]], finishes.trim)
  })
  if (isCar) return
  const across = (middle[0][0] + middle[1][0]) / 2
  sheet.line([[across, middle[0][1]], [across, middle[2][1]]], { width: 0.012, finish: finishes.trim })
}
