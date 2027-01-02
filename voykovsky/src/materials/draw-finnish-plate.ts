import { drawCountryStrip } from './draw-german-plate'
import { drawPlateCharacter } from './draw-plate-character'
import type { PaintSheet } from './paint-sheet'
import { vehicleFinishes } from './vehicle-finishes'
import { box, rounded } from './vehicle-drawing'

const letter = { width: 0.043, height: 0.073, step: 0.054, thickness: 0.0095 }
const dash = 0.032

/** Finnish plate: blue strip, three letters, a dash and three digits. The numbers are invented */
export function drawFinnishPlate({ sheet, letters, digits }: { sheet: PaintSheet; letters: string; digits: string }) {
  const { trim, plate, plateInk } = vehicleFinishes
  sheet.fill(box(-0.27, -0.06, 0.27, 0.06), trim)
  sheet.fill(box(-0.257, -0.052, 0.257, 0.052), plate)
  sheet.line(rounded(box(-0.253, -0.0485, 0.253, 0.0485), 0.008), { width: 0.0035, finish: plateInk, isClosed: true })
  drawCountryStrip({ sheet, country: ['F', 'I'] })
  const wide = (letters.length + digits.length) * letter.step + dash
  const start = 0.022 - wide / 2
  const drawn = Array.from(letters + digits)
  drawn.forEach((character, i) => drawPlateCharacter({ sheet, character, left: start + i * letter.step + (i < letters.length ? 0 : dash), low: -letter.height / 2, width: letter.width, height: letter.height, thickness: letter.thickness }))
  const middle = start + letters.length * letter.step + dash / 2 - 0.005
  sheet.fill(box(middle - 0.01, -0.005, middle + 0.01, 0.005), plateInk)
}
