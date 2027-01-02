import { drawHeadlamp } from './draw-headlamp'
import { drawWindscreen } from './draw-windscreen'
import type { Point } from './paint-sheet'
import { box, oval, rounded, seam, type VehicleDrawing } from './vehicle-drawing'
import { vehicleFinishes as finishes } from './vehicle-finishes'

/** Fronts of vans that differ from the usual one */
export function drawVanNose({ sheet, shape, nose }: VehicleDrawing & { nose: 'bonnet' | 'loaf' }) {
  if (nose === 'bonnet') drawDeepGrille({ sheet, shape })
  else drawFlatNose({ sheet, shape })
  drawWindscreen({ sheet, shape })
}

/** Black plastic bumper and a high grille that widens upwards between tall lamps */
function drawDeepGrille({ sheet, shape }: VehicleDrawing) {
  const { rows, bumper, grille, lamps: { front: { inner, high } }, plates } = shape.body
  const bottom = rows[0][0]
  sheet.fill(box(-0.03, bottom - 0.05, 1.1, bumper.front - 0.02), finishes.plastic)
  sheet.line([[-0.03, bumper.front], [1.1, bumper.front]], seam)
  const intake = rounded(box(-0.6, bottom + 0.07, 0.5, plates.front - 0.09), 0.02)
  sheet.fill(intake, finishes.black)
  sheet.fill(oval(0.72, bottom + 0.15, 0.05, 0.05), finishes.trim)
  sheet.fill(oval(0.72, bottom + 0.15, 0.04, 0.04), { ...finishes.lens, colour: '#8a9399' })
  const mouth = rounded([[-0.6, grille.low], [inner - 0.16, grille.low], [inner - 0.04, grille.high - 0.05], [inner - 0.05, grille.high], [-0.6, grille.high]], 0.03)
  sheet.line(mouth, { width: 0.03, finish: finishes.plastic, isClosed: true })
  sheet.fill(mouth, finishes.black)
  sheet.inside(mouth, () => {
    for (let y = grille.low + 0.055; y < grille.high; y += 0.062) sheet.line([[-0.03, y], [inner, y]], { width: 0.024, finish: finishes.trim })
  })
  drawHeadlamp({ sheet, shape })
  sheet.line([[-0.03, high + 0.014], [1.1, high + 0.014]], seam)
}

/** Flat sheet metal with one round lamp on each side, a narrow slotted grille and a bare steel bumper */
function drawFlatNose({ sheet, shape }: VehicleDrawing) {
  const { rows, bumper, grille, lamps: { front: { inner, low, high } } } = shape.body
  const bottom = rows[0][0]
  sheet.fill(box(-0.03, bottom - 0.05, 1.1, bumper.front), finishes.housing)
  sheet.line([[-0.03, bumper.front], [1.1, bumper.front]], { width: 0.018, finish: finishes.gap })
  const field = rounded(box(-0.6, grille.low, inner - 0.07, grille.high), 0.03)
  sheet.line(field, { width: 0.024, finish: finishes.ridge, isClosed: true })
  sheet.inside(field, () => {
    for (let z = 0.02; z < inner - 0.08; z += 0.052) sheet.fill(rounded(box(z, grille.low + 0.025, z + 0.03, grille.high - 0.025), 0.01), finishes.black)
  })
  const [z, y, radius] = [inner + 0.1, (low + high) / 2, (high - low) / 2]
  const rings: [number, typeof finishes.chrome][] = [[1.12, finishes.recess], [1, finishes.chrome], [0.88, finishes.reflector], [0.3, finishes.lens]]
  for (const [share, finish] of rings) sheet.fill(oval(z, y, radius * share, radius * share), finish)
  // side lamp and turn signal above the lamp
  sheet.fill(oval(z + 0.06, high + 0.065, 0.034, 0.034), finishes.amber)
  // pressed line under the windscreen
  const line: Point[] = [[-0.03, high + 0.05], [inner, high + 0.05]]
  sheet.line(line, { width: 0.03, finish: finishes.ridge })
}
