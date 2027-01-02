import { drawPlateCharacter } from './draw-plate-character'
import type { PaintSheet } from './paint-sheet'
import { vehicleFinishes } from './vehicle-finishes'
import { box, oval, rounded } from './vehicle-drawing'

const letter = { width: 0.0385, height: 0.071, step: 0.0478, thickness: 0.0092 }
/** Room for the two round seals between the district and the rest */
const seals = 0.043

/** German plate 520 x 112 mm: blue strip, district, two seals, letters and digits. The numbers are invented */
export function drawGermanPlate({ sheet, district, number }: { sheet: PaintSheet; district: string; number: string }) {
  const { trim, plate, plateInk } = vehicleFinishes
  sheet.fill(box(-0.27, -0.06, 0.27, 0.06), trim)
  sheet.fill(box(-0.257, -0.052, 0.257, 0.052), plate)
  sheet.line(rounded(box(-0.253, -0.0485, 0.253, 0.0485), 0.008), { width: 0.004, finish: plateInk, isClosed: true })
  drawCountryStrip({ sheet, country: ['D'] })
  const characters = Array.from(district + number)
  const wide = characters.length * letter.step + seals
  // the first characters keep near the strip on long numbers, short ones stand in the middle
  const start = -0.206 + Math.max(0.456 - wide, 0) / 2 + (letter.step - letter.width) / 2
  characters.forEach((character, i) => drawPlateCharacter({ sheet, character, left: start + i * letter.step + (i < district.length ? 0 : seals), low: -letter.height / 2, width: letter.width, height: letter.height, thickness: letter.thickness }))
  const middle = start + district.length * letter.step + seals / 2 - 0.005
  sheet.fill(oval(middle, 0.0225, 0.0165, 0.0165), { ...plate, colour: '#4d8f5a' })
  sheet.fill(oval(middle, 0.0225, 0.006, 0.006), { ...plate, colour: '#d8dad6' })
  sheet.fill(oval(middle, -0.0205, 0.0195, 0.0195), { ...plate, colour: '#a9adb0' })
  sheet.fill(oval(middle, -0.0205, 0.0145, 0.0145), { ...plate, colour: '#e2e3df' })
  sheet.fill(box(middle - 0.0055, -0.028, middle + 0.0055, -0.0125), { ...plate, colour: '#b3473a' })
}

/** Twelve yellow stars, too small to be more than dots, over the letters of the country */
export function drawCountryStrip({ sheet, country }: { sheet: PaintSheet; country: string[] }) {
  const { plate } = vehicleFinishes
  const [left, right] = [-0.251, -0.208]
  const middle = (left + right) / 2
  sheet.fill(box(left, -0.0465, right, 0.0465), { ...plate, colour: '#12388f' })
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2
    sheet.fill(oval(middle + Math.cos(angle) * 0.0125, 0.02 + Math.sin(angle) * 0.0125, 0.0021, 0.0021), { ...plate, colour: '#f0cf2e' })
  }
  const width = country.length > 1 ? 0.011 : 0.017
  const first = middle - (country.length * (width + 0.003) - 0.003) / 2
  country.forEach((character, i) => drawPlateCharacter({ sheet, character, left: first + i * (width + 0.003), low: -0.037, width, height: 0.026, thickness: 0.0046, finish: plate }))
}
