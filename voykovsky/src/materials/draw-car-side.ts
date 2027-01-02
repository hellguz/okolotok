import type { Point } from './paint-sheet'
import { drawCarHeadlamp } from './draw-car-headlamp'
import { drawTailLampSide } from './draw-car-tail-lamp'
import { drawSteelBumper } from './draw-steel-bumper'
import { drawWindowBand } from './draw-window-band'
import { box, oval, seam, steps, type VehicleDrawing } from './vehicle-drawing'
import { vehicleFinishes as finishes } from './vehicle-finishes'

/** Side of a passenger car: windows, doors, sill, bumper joints and lamps */
export function drawCarSide({ sheet, shape }: VehicleDrawing) {
  const { body } = shape
  const { panes, doors, wheel, bumper, blind, lamps, length, cladding } = body
  const bottom = body.rows[0][0]
  const [head, tail] = [length / 2 + 0.1, -length / 2 - 0.1]
  const [ahead, behind] = [wheel.front + wheel.arch, wheel.rear - wheel.arch]
  const [from, to] = [wheel.rear + wheel.arch - 0.05, wheel.front - wheel.arch + 0.05]
  // unpainted lower edge all around
  sheet.fill(box(tail, bottom - 0.05, head, bottom + 0.045), finishes.plastic)
  sheet.fill([[from, bottom + 0.04], [to, bottom + 0.04], [to, bottom + 0.075], [from, bottom + 0.075]], finishes.plasticDeep)
  if (cladding) drawCladding({ sheet, shape, cladding })
  // pressed line that rises towards the tail
  sheet.line([[to + 0.02, bottom + 0.23], [from - 0.02, bottom + 0.3]], { width: 0.05, finish: finishes.ridge })
  drawWindowBand({ sheet, shape })
  const waist = blind.low
  const top = panes.middle[2][1] + 0.03
  const [first, second, last] = doors
  const sill = bottom + 0.085
  const foot = panes.door[0]
  sheet.line([[foot[0] - 0.02, foot[1] - 0.02], [first + 0.02, waist - 0.12], [first, bottom + 0.43], [first - 0.03, sill + 0.04], [first - 0.07, sill], [second, sill], [second, waist]], seam)
  // the rear door gives way to the wheel
  const around = steps(8).map((t): Point => {
    const angle = 0.2 + t * 0.95
    return [wheel.rear + Math.cos(angle) * (wheel.arch + 0.06), wheel.radius + Math.sin(angle) * (wheel.arch + 0.06)]
  }).filter(([x]) => x > last)
  sheet.line([[second, sill], [wheel.rear + wheel.arch + 0.1, sill], [wheel.rear + wheel.arch + 0.065, sill + 0.05], ...around, [last, waist - 0.16], [last - 0.015, waist]], seam)
  sheet.line([[second, waist], [second, top]], { width: 0.006, finish: finishes.gap })
  for (const x of [second + 0.13, last + 0.13]) sheet.fill(oval(x, waist - 0.122, 0.075, 0.03), { ...finishes.recess, height: 0.3 })
  drawSteelBumper({ sheet, shape }, { from: ahead + 0.12, to: head, top: bumper.front })
  drawSteelBumper({ sheet, shape }, { from: tail, to: behind - 0.12, top: bumper.rear })
  // bumper joints between wheel opening and lamp
  const front = shape.seamAt({ isFront: true, y: lamps.front.low }).x
  sheet.line([[ahead - 0.03, bumper.front - 0.05], [front - lamps.front.reach * 0.3, lamps.front.low + 0.035]], seam)
  sheet.line([[behind + 0.02, bumper.rear - 0.03], [behind - 0.05, bumper.rear + 0.01], [tail, bumper.rear + 0.01]], seam)
  drawCarHeadlamp({ sheet, shape, isSide: true })
  drawTailLampSide({ sheet, shape })
}

/** Black plastic along the sill, around the wheel openings and on the lower bumpers */
function drawCladding({ sheet, shape: { body }, cladding }: VehicleDrawing & { cladding: number }) {
  const { rows, wheel, length } = body
  const top = rows[0][0] + cladding
  sheet.fill(box(-length / 2 - 0.1, rows[0][0] - 0.05, length / 2 + 0.1, top), finishes.plastic)
  for (const axle of [wheel.front, wheel.rear]) sheet.line(oval(axle, wheel.radius, wheel.arch, wheel.arch), { width: 0.13, finish: finishes.plastic, isClosed: true })
  sheet.line([[wheel.rear + wheel.arch, top - 0.03], [wheel.front - wheel.arch, top - 0.03]], { width: 0.014, finish: finishes.plasticDeep })
}
