import type { Point } from './paint-sheet'
import { steps, type VehicleDrawing } from './vehicle-drawing'
import { vehicleFinishes as finishes } from './vehicle-finishes'

/** Glass with a black printed edge, from pillar to pillar */
export function drawWindscreen({ sheet, shape }: VehicleDrawing) {
  const { screen } = shape.body
  const heights = steps(10).map((t) => screen.foot + (screen.top - screen.foot) * t)
  const edge = heights.map((y): Point => [shape.pointAt({ zone: 'front', t: 0 }, y).z + 0.028, y])
  const [low, high] = [edge[0][1], edge[10][1]]
  sheet.fill([[-0.03, low - 0.02], [edge[0][0], low - 0.02], ...edge.slice(0, 10), [edge[10][0] - 0.02, high - 0.012], [-0.03, high - 0.005]], finishes.printed)
  const pane = edge.slice(1, 10).map(([z, y]): Point => [z - 0.045, y])
  sheet.fill([[-0.03, low + 0.055], [pane[0][0] - 0.04, low + 0.055], ...pane, [-0.03, high - 0.045]], finishes.glass)
  sheet.fill([[-0.03, high], [0.09, high], [0.07, high - 0.085], [-0.03, high - 0.095]], finishes.trim)
}
