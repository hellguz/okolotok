import { drawPlateCharacter } from './draw-plate-character'
import type { PaintSheet } from './paint-sheet'
import { vehicleFinishes } from './vehicle-finishes'

/** Russian plate 520 x 112 mm: letter, three digits, two letters and a box with the region. The numbers are invented */
export function drawNumberPlate({ sheet, number, region }: { sheet: PaintSheet; number: string; region: string }) {
  const { trim, plate, plateInk } = vehicleFinishes
  if (number.length !== 6) throw new Error(`A number plate has six characters, not "${number}"`)
  sheet.fill([[-0.27, -0.06], [0.27, -0.06], [0.27, 0.06], [-0.27, 0.06]], trim)
  sheet.fill([[-0.254, -0.05], [0.254, -0.05], [0.254, 0.05], [-0.254, 0.05]], plate)
  sheet.line([[-0.25, -0.046], [0.25, -0.046], [0.25, 0.046], [-0.25, 0.046]], { width: 0.0035, finish: plateInk, isClosed: true })
  sheet.line([[0.112, -0.046], [0.112, 0.046]], { width: 0.0035, finish: plateInk })
  const isDigit = [false, true, true, true, false, false]
  Array.from(number).forEach((character, i) => {
    const height = isDigit[i] ? 0.066 : 0.05
    drawPlateCharacter({ sheet, character, left: -0.229 + i * 0.0565, low: -0.033, width: 0.037, height, thickness: 0.0092 })
  })
  const step = 0.031
  const start = 0.181 - (region.length * step) / 2 + 0.004
  Array.from(region).forEach((character, i) => drawPlateCharacter({ sheet, character, left: start + i * step, low: -0.008, width: 0.022, height: 0.044, thickness: 0.0068 }))
  Array.from('RUS').forEach((character, i) => drawPlateCharacter({ sheet, character, left: 0.13 + i * 0.016, low: -0.035, width: 0.01, height: 0.016, thickness: 0.003 }))
  const flag = ['#e8e8e8', '#24479b', '#b3262a']
  flag.forEach((colour, i) => {
    const y = -0.0195 - i * 0.0052
    sheet.fill([[0.194, y - 0.0052], [0.226, y - 0.0052], [0.226, y], [0.194, y]], { ...plate, colour })
  })
}
