import type { CarFace } from '../geometry/vehicle-body'
import type { PaintSheet, Point } from './paint-sheet'
import { box, oval, rounded, seam, type VehicleDrawing } from './vehicle-drawing'
import { vehicleFinishes as finishes } from './vehicle-finishes'

/** Air intakes, fog lamps and shut line of the bonnet of a passenger car */
export function drawCarGrille(drawing: VehicleDrawing) {
  drawings[drawing.shape.body.face ?? 'slot'](drawing)
}

const drawings: Record<CarFace, (drawing: VehicleDrawing) => void> = { slot: drawSlot, slim: drawSlim, bars: drawBars, mesh: drawMesh, round: drawSmile, square: drawSquare }

/** Slim upper grille that runs into the lamps, wide air intake below */
function drawSlot({ sheet, shape: { body } }: VehicleDrawing) {
  const { grille, lamps, plates, rows } = body
  const { inner, low, high } = lamps.front
  const bottom = rows[0][0]
  drawOpening({ sheet, step: 0.034, outline: [[-0.4, bottom + 0.06], [0.47, bottom + 0.06], [0.54, plates.front - 0.13], [0.5, plates.front - 0.085], [-0.4, plates.front - 0.085]] })
  const pocket = rounded([[0.6, bottom + 0.075], [0.76, bottom + 0.09], [0.79, plates.front - 0.03], [0.74, plates.front - 0.01], [0.63, plates.front - 0.1]], 0.02)
  sheet.fill(pocket, finishes.black)
  drawFogLamp({ sheet, z: 0.68, y: bottom + 0.125, radius: 0.034 })
  const slot: Point[] = [[-0.03, grille.low], [inner - 0.09, grille.low], [inner + 0.02, low + 0.022], [inner + 0.01, high - 0.04], [inner - 0.05, grille.high], [-0.03, grille.high]]
  sheet.fill(slot, finishes.black)
  sheet.inside(slot, () => {
    const gap = (grille.high - grille.low) / Math.max(Math.round((grille.high - grille.low) / 0.036), 2)
    for (let y = grille.low + gap; y < grille.high - gap * 0.3; y += gap) sheet.line([[-0.03, y], [inner + 0.05, y]], { width: gap * 0.36, finish: { ...finishes.trim, height: 0.5 } })
  })
  sheet.line([[-0.03, grille.low], [inner - 0.09, grille.low], [inner + 0.02, low + 0.022]], { width: 0.013, finish: finishes.brightTrim })
  sheet.line([[-0.03, grille.high + 0.022], [inner - 0.05, grille.high + 0.022], [inner + 0.04, high - 0.03], [0.66, high + 0.012], [1.1, high + 0.012]], seam)
}

/** Closed painted nose with a mere slit; the air enters through a large mouth in the bumper */
function drawSlim({ sheet, shape: { body } }: VehicleDrawing) {
  const { grille, lamps, plates, rows } = body
  const { inner, low, high } = lamps.front
  const bottom = rows[0][0]
  drawOpening({ sheet, step: 0.045, outline: [[-0.4, bottom + 0.055], [0.4, bottom + 0.055], [0.5, bottom + 0.13], [0.53, plates.front + 0.02], [0.46, plates.front + 0.09], [-0.4, plates.front + 0.09]], radius: 0.05 })
  for (const [y, z] of [[bottom + 0.13, 0.7], [bottom + 0.165, 0.69]]) sheet.line([[z - 0.06, y], [z + 0.07, y + 0.012]], { width: 0.016, finish: finishes.light })
  sheet.fill([[-0.03, grille.low], [inner - 0.06, grille.low], [inner - 0.02, grille.high], [-0.03, grille.high]], finishes.black)
  sheet.line([[-0.03, high + 0.004], [inner - 0.03, high - 0.02], [inner + 0.12, low + (high - low) * 0.72], [0.66, high + 0.018], [1.1, high + 0.03]], seam)
}

/** Tall grille with a few broad bars above a black bumper with a bright guard */
function drawBars({ sheet, shape: { body } }: VehicleDrawing) {
  const { grille, lamps, plates, rows } = body
  const { inner, high } = lamps.front
  const bottom = rows[0][0]
  sheet.fill([[-0.03, bottom - 0.05], [1.1, bottom - 0.05], [1.1, bottom + 0.3], [0.7, bottom + 0.3], [0.56, plates.front - 0.085], [-0.03, plates.front - 0.085]], finishes.plastic)
  drawOpening({ sheet, step: 0.04, outline: [[-0.4, bottom + 0.1], [0.5, bottom + 0.1], [0.44, plates.front - 0.1], [-0.4, plates.front - 0.1]] })
  sheet.fill([[-0.03, bottom - 0.05], [0.4, bottom - 0.05], [0.46, bottom + 0.085], [-0.03, bottom + 0.085]], { ...finishes.rim, height: 0.56 })
  drawFogLamp({ sheet, z: 0.72, y: bottom + 0.2, radius: 0.04 })
  const frame = rounded([[-0.4, grille.low], [inner - 0.12, grille.low], [inner - 0.06, grille.low + 0.08], [inner - 0.07, grille.high], [-0.4, grille.high]], 0.03)
  sheet.fill(frame, finishes.black)
  sheet.inside(frame, () => {
    for (const share of [0.22, 0.5, 0.78]) {
      const y = grille.low + (grille.high - grille.low) * share
      sheet.fill(box(-0.03, y - 0.02, inner, y + 0.02), { ...finishes.trim, height: 0.6 })
      sheet.line([[-0.03, y + 0.016], [inner, y + 0.016]], { width: 0.008, finish: finishes.brightTrim })
    }
  })
  sheet.line(frame, { width: 0.012, finish: finishes.trim, isClosed: true })
  sheet.line([[-0.03, high + 0.018], [1.1, high + 0.018]], seam)
}

/** Low grille that widens downwards, filled with a net, above an intake over the whole width */
function drawMesh({ sheet, shape: { body } }: VehicleDrawing) {
  const { grille, lamps, plates, rows } = body
  const { inner, high } = lamps.front
  const bottom = rows[0][0]
  drawOpening({ sheet, step: 0.05, outline: [[-0.4, bottom + 0.065], [0.74, bottom + 0.065], [0.78, plates.front - 0.11], [-0.4, plates.front - 0.085]] })
  drawFogLamp({ sheet, z: 0.66, y: bottom + 0.115, radius: 0.036 })
  const frame = rounded([[-0.4, grille.low], [inner - 0.05, grille.low], [inner - 0.1, grille.high], [-0.4, grille.high]], 0.03)
  sheet.fill(frame, finishes.black)
  sheet.inside(frame, () => {
    for (let z = -0.2; z < inner + 0.2; z += 0.034) {
      for (const lean of [-1, 1]) sheet.line([[z, grille.low], [z + lean * (grille.high - grille.low), grille.high]], { width: 0.007, finish: { ...finishes.trim, colour: '#2a2c2e', height: 0.5 } })
    }
  })
  sheet.line(frame, { width: 0.012, finish: finishes.trim, isClosed: true })
  sheet.line([[-0.03, grille.high - 0.004], [inner - 0.12, grille.high - 0.004]], { width: 0.014, finish: finishes.brightTrim })
  sheet.line([[-0.03, high + 0.012], [1.1, high + 0.012]], seam)
}

/** Friendly small car: a short slot and a black field around the number plate */
function drawSmile({ sheet, shape: { body } }: VehicleDrawing) {
  const { grille, lamps, plates, rows } = body
  const { inner, high } = lamps.front
  const bottom = rows[0][0]
  drawOpening({ sheet, step: 0.04, outline: [[-0.4, bottom + 0.07], [0.36, bottom + 0.07], [0.44, plates.front], [0.36, plates.front + 0.1], [-0.4, plates.front + 0.1]], radius: 0.06 })
  drawFogLamp({ sheet, z: 0.6, y: bottom + 0.13, radius: 0.042 })
  sheet.line([[-0.03, grille.low + 0.02], [0.27, grille.low + 0.024]], { width: 0.03, finish: finishes.black })
  sheet.line([[-0.03, high - 0.02], [inner - 0.02, high - 0.014], [0.6, high + 0.03], [1.1, high + 0.05]], seam)
}

/** Black grille with upright bars and a bright frame between the lamps, no openings below */
function drawSquare({ sheet, shape: { body } }: VehicleDrawing) {
  const { grille: { low, high }, lamps: { front: { inner } }, rows } = body
  const bottom = rows[0][0]
  const field = box(-0.03, low, inner - 0.012, high)
  sheet.fill(field, finishes.black)
  sheet.inside(field, () => {
    for (let z = 0.012; z < inner; z += 0.024) sheet.line([[z, low], [z, high]], { width: 0.008, finish: finishes.steel })
  })
  for (const y of [low, high]) sheet.line([[-0.03, y], [1.1, y]], { width: 0.013, finish: finishes.chrome })
  for (const z of [0.12, 0.3]) sheet.line([[z, bottom + 0.05], [z + 0.12, bottom + 0.05]], { width: 0.022, finish: finishes.black })
  sheet.line([[-0.03, high + 0.03], [1.1, high + 0.03]], seam)
}

/** Dark opening with thin bars */
function drawOpening({ sheet, outline, step, radius = 0.02 }: { sheet: PaintSheet; outline: Point[]; step: number; radius?: number }) {
  const mouth = rounded(outline, radius)
  const heights = outline.map(([, y]) => y)
  const [low, high] = [Math.min(...heights), Math.max(...heights)]
  sheet.line(mouth, { width: 0.02, finish: finishes.recess, isClosed: true })
  sheet.fill(mouth, finishes.black)
  sheet.inside(mouth, () => {
    for (let y = low + step * 0.9; y < high; y += step) sheet.line([[-0.03, y], [1, y]], { width: 0.011, finish: { ...finishes.plastic, height: 0.5 } })
  })
}

function drawFogLamp({ sheet, z, y, radius }: { sheet: PaintSheet; z: number; y: number; radius: number }) {
  sheet.fill(oval(z, y, radius * 1.25, radius * 1.15), finishes.trim)
  sheet.fill(oval(z, y, radius, radius * 0.88), finishes.steel)
  sheet.fill(oval(z, y, radius * 0.82, radius * 0.7), { ...finishes.lens, colour: '#8a9399' })
}
