import type { Point } from './paint-sheet'
import { oval, type VehicleDrawing } from './vehicle-drawing'
import { vehicleFinishes as finishes } from './vehicle-finishes'

/** Light alloy wheel with dark gaps; five spokes are split in two, more are single. One unit is the radius of the tyre */
export function drawSpokedWheel({ sheet, shape, spokes }: VehicleDrawing & { spokes: number }) {
  const { rim, radius } = shape.body.wheel
  const r = rim / radius
  const metal = { ...finishes.rim, colour: '#a6a9ad', height: 0.56 }
  sheet.fill([[-1.02, -1.02], [1.02, -1.02], [1.02, 1.02], [-1.02, 1.02]], finishes.rubber)
  sheet.line(oval(0, 0, r + (1 - r) * 0.55, r + (1 - r) * 0.55), { width: 0.02, finish: finishes.rubberMark, isClosed: true })
  sheet.fill(oval(0, 0, r, r), metal)
  sheet.fill(oval(0, 0, r * 0.9, r * 0.9), { ...finishes.black, height: 0.2 })
  // brake disc behind the spokes
  sheet.fill(oval(0, 0, r * 0.62, r * 0.62), { ...finishes.steel, colour: '#2a2a2b', height: 0.2 })
  const isSplit = spokes <= 5
  for (let i = 0; i < spokes; i++) {
    const angle = (i / spokes) * Math.PI * 2 + Math.PI / 2
    const at = (distance: number, across: number): Point => [(Math.cos(angle) * distance - Math.sin(angle) * across) * r, (Math.sin(angle) * distance + Math.cos(angle) * across) * r]
    if (!isSplit) sheet.fill([at(0.15, -0.075), at(0.92, -0.05), at(0.92, 0.05), at(0.15, 0.075)], metal)
    else for (const side of [-1, 1]) sheet.fill([at(0.15, side * 0.01), at(0.93, side * 0.15), at(0.93, side * 0.27), at(0.15, side * 0.17)], metal)
  }
  sheet.fill(oval(0, 0, r * 0.25, r * 0.25), metal)
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + 0.3
    sheet.fill(oval(Math.cos(angle) * r * 0.175, Math.sin(angle) * r * 0.175, r * 0.026, r * 0.026), finishes.black)
  }
  sheet.fill(oval(0, 0, r * 0.1, r * 0.1), { ...finishes.trim, height: 0.6 })
}
