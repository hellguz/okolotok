import { createVehicleShape } from '../geometry/create-vehicle-shape'
import { plateStep, vehicleAtlasSize, vehicleSwatches, vehicleTiles } from '../geometry/vehicle-atlas'
import type { Outline, VehicleBody } from '../geometry/vehicle-body'
import { createRandom } from '../geometry/create-random'
import { local } from '../place/local'
import type { Blocks } from '../textures/packing'
import { drawCarFront } from './draw-car-front'
import { drawCarRear } from './draw-car-rear'
import { drawCarSide } from './draw-car-side'
import { drawHeadlamp, drawHeadlampSide } from './draw-headlamp'
import { drawFinnishPlate } from './draw-finnish-plate'
import { drawGermanPlate } from './draw-german-plate'
import { drawNumberPlate } from './draw-number-plate'
import { drawVanNose } from './draw-van-nose'
import { drawSpokedWheel } from './draw-spoked-wheel'
import { drawWindowBand } from './draw-window-band'
import { drawWindscreen } from './draw-windscreen'
import { packVehicleSheet } from './pack-vehicle-sheet'
import { PaintSheet, type Point } from './paint-sheet'
import { box, oval, rounded, seam, shrunk, steps, type VehicleDrawing } from './vehicle-drawing'
import { vehicleFinishes as finishes } from './vehicle-finishes'

/** The letters that Russian plates share with the Latin alphabet */
const plateLetters = 'ABEKMHOPCTYX'
const germanLetters = 'ABCDEFGHJKLMNPRSTUVWXZ'

/** Paint windows, lamps, gaps, bumpers, pressed panels and wheels of one vehicle: the pixels of the three textures of its atlas, as the blocks that the graphics chip reads without unpacking where it reads any, with all smaller sizes, and with isHalf at half the width and height. Needs no page, so that a worker can do it */
export function paintVehicle({ body, blocks, isHalf }: { body: VehicleBody; blocks: Blocks; isHalf: boolean }) {
  const shape = createVehicleShape(body)
  const sheet = new PaintSheet({ size: vehicleAtlasSize, ground: finishes.paint })
  const drawing = { sheet, shape }
  for (const { name, left, top, size } of vehicleSwatches) sheet.fill(box(left, top, left + size, top + size), finishes[name])
  if (shape.body.kind === 'car') drawCar(drawing)
  else drawVan(drawing)
  sheet.tile({ ...vehicleTiles.bonnet, originX: vehicleTiles.bonnet.originX + shape.bonnetShift }, () => drawBonnet(drawing))
  const random = createRandom(Math.round(body.length * 100))
  local.plates.codes.forEach((code, i) => {
    const { left, bottom } = vehicleTiles.plate
    const tile = { ...vehicleTiles.plate, left: left + (i % 2) * plateStep.x, bottom: bottom + Math.floor(i / 2) * plateStep.y }
    sheet.tile(tile, () => drawPlate({ sheet, code, random }))
  })
  return packVehicleSheet({ ...sheet.pack(), blocks, isHalf })
}

function drawPlate({ sheet, code, random }: { sheet: PaintSheet; code: string; random: () => number }) {
  if (local.plates.style === 'german') return drawGermanPlate({ sheet, district: code, number: inventGermanNumber({ district: code, random }) })
  if (local.plates.style === 'finnish') return drawFinnishPlate({ sheet, letters: code, digits: String(100 + Math.floor(random() * 900)) })
  drawNumberPlate({ sheet, number: inventNumber(random), region: code })
}

/** One letter, three digits, two letters */
function inventNumber(random: () => number) {
  const [first, second, third] = [0, 1, 2].map(() => plateLetters[Math.floor(random() * plateLetters.length)])
  return `${first}${String(1 + Math.floor(random() * 999)).padStart(3, '0')}${second}${third}`
}

/** One or two letters and two to four digits, seven characters at most with the district. Pairs of letters that nobody gets are left out */
function inventGermanNumber({ district, random }: { district: string; random: () => number }) {
  const pair = [0, 1].map(() => germanLetters[Math.floor(random() * germanLetters.length)]).join('')
  const letters = ['HJ', 'KZ', 'NS', 'SA', 'SS', 'AH', 'HH'].includes(pair) || random() < 0.3 ? pair[0] : pair
  const most = Math.min(7 - district.length - letters.length, 4)
  const digits = 2 + Math.floor(random() * (most - 1))
  return letters + String(10 ** (digits - 1) + Math.floor(random() * 9 * 10 ** (digits - 1)))
}

function drawCar({ sheet, shape }: VehicleDrawing) {
  const { wheel, length } = shape.body
  sheet.tile(vehicleTiles.side, () => drawCarSide({ sheet, shape }))
  sheet.tile(vehicleTiles.front, () => drawCarFront({ sheet, shape }))
  sheet.tile(vehicleTiles.rear, () => drawCarRear({ sheet, shape }))
  // joints between the roof and the sides
  sheet.tile(vehicleTiles.top, () => sheet.line([[-length / 2, 0.47], [length / 2, 0.47]], { width: 0.03, finish: { ...finishes.recess, height: 0.36 } }))
  sheet.tile(vehicleTiles.wheel, () => drawSpokedWheel({ sheet, shape, spokes: wheel.spokes ?? 5 }))
}

function drawVan(drawing: VehicleDrawing) {
  const { sheet } = drawing
  sheet.tile(vehicleTiles.side, () => drawSide(drawing))
  sheet.tile(vehicleTiles.sideBlind, () => drawBlindSide(drawing))
  sheet.tile(vehicleTiles.front, () => drawFront(drawing))
  sheet.tile(vehicleTiles.rear, () => drawRear({ ...drawing, isGlazed: true }))
  sheet.tile(vehicleTiles.rearBlind, () => drawRear({ ...drawing, isGlazed: false }))
  sheet.tile(vehicleTiles.top, () => drawRoof(drawing))
  sheet.tile(vehicleTiles.wheel, () => drawWheel(drawing))
}

function drawSide({ sheet, shape }: VehicleDrawing) {
  const { body } = shape
  const { panes, doors, wheel, strip, bumper, rail, blind, lamps } = body
  const bottom = body.rows[0][0]
  const [head, tail] = [body.length / 2, -body.length / 2]
  // bumpers run around the corners up to the wheel openings
  const ahead = wheel.front + wheel.arch
  const behind = wheel.rear - wheel.arch
  sheet.fill([[ahead - 0.1, bottom - 0.05], [head + 0.1, bottom - 0.05], [head + 0.1, bumper.front], [ahead + 0.02, bumper.front], [ahead - 0.03, bumper.front - 0.06]].map(([x, y]): Point => [x, Math.min(y, bottom + 0.13)]), finishes.plastic)
  sheet.line([[ahead - 0.05, bumper.front - 0.07], [ahead + 0.02, bumper.front], [head, bumper.front]], seam)
  sheet.fill([[tail - 0.1, bottom - 0.05], [behind + 0.1, bottom - 0.05], [behind + 0.03, bumper.rear - 0.05], [behind - 0.03, bumper.rear], [tail - 0.1, bumper.rear]], finishes.plastic)
  sheet.line([[behind + 0.05, bumper.rear - 0.06], [behind - 0.03, bumper.rear], [tail, bumper.rear]], seam)
  // rub strip and dark lower edge between the wheels
  const [from, to] = [wheel.rear + wheel.arch - 0.05, wheel.front - wheel.arch + 0.05]
  sheet.fill(box(from, strip[0], to, strip[1]), { ...finishes.plastic, height: 0.6 })
  sheet.fill(box(from, bottom - 0.05, to, bottom + 0.045), finishes.plasticDeep)
  sheet.fill(box(behind - 0.42, strip[0] + 0.02, behind, strip[1]), { ...finishes.plastic, height: 0.6 })
  if (body.hasWindowBand) drawWindowBand({ sheet, shape })
  else drawPanes({ sheet, shape })
  // doors: front door, sliding door
  const waist = blind.low
  const top = panes.middle[2][1] + 0.05
  const [first, second, last] = doors
  const foot = panes.door[0]
  sheet.line([[foot[0] + 0.05, foot[1] - 0.01], [first + 0.06, waist - 0.16], [first, 0.72], [first - 0.01, bottom + 0.05], [second, bottom + 0.05], [second, top], [panes.door[3][0] - 0.02, top]], seam)
  sheet.line([[second, bottom + 0.05], [last + 0.04, bottom + 0.05], [last + 0.04, wheel.radius + 0.32], [last, wheel.radius + 0.42], [last, top]], seam)
  for (const x of [second + 0.13, second - 0.14]) sheet.fill(oval(x, waist - 0.175, 0.105, 0.034), { ...finishes.recess, height: 0.3 })
  sheet.fill(oval(second + 0.27, waist - 0.18, 0.011, 0.011), finishes.trim)
  // sliding rail
  if (rail > 0) sheet.fill(box(blind.to + 0.04, rail - 0.016, last - 0.01, rail + 0.016), finishes.gap)
  // fuel flap behind the front door
  sheet.line(rounded(box(second - 0.4, waist - 0.42, second - 0.23, waist - 0.25), 0.025), { ...seam, width: 0.006, isClosed: true })
  // repeater on the wing
  sheet.fill(rounded(box(ahead - 0.36, waist - 0.19, ahead - 0.27, waist - 0.155), 0.012), finishes.amber)
  drawLampSides({ sheet, shape })
  if (lamps.rear.low > bumper.rear) sheet.line([[tail + 0.5, bumper.rear + 0.09], [last - 0.05, bumper.rear + 0.09]], { width: 0.012, finish: finishes.recess })
}

/** Glass sits in one dark band with narrow gaps, the way bonded van windows do */
function drawPanes({ sheet, shape }: VehicleDrawing) {
  const { door, quarter, middle, rear } = shape.body.panes
  for (const pane of [door, middle, rear]) {
    const outline = rounded(pane, 0.05)
    sheet.line(outline, { width: 0.05, finish: finishes.trim, isClosed: true })
    sheet.fill(outline, finishes.glass)
  }
  // fixed quarter light in front of the door window
  sheet.inside(rounded(door, 0.05), () => sheet.line([[quarter, door[0][1] - 0.02], [quarter - 0.05, door[2][1] + 0.03]], { width: 0.034, finish: finishes.trim }))
  // black corner that carries the mirror
  sheet.inside(rounded(door, 0.05), () => sheet.fill([[door[0][0] + 0.1, door[0][1] - 0.05], [door[0][0] - 0.2, door[0][1] - 0.05], [door[0][0] - 0.2, door[0][1] + 0.09], [door[0][0] - 0.02, door[0][1] + 0.16]], finishes.trim))
  // sliding window inside the middle pane
  const across = (middle[0][0] + middle[1][0]) / 2
  sheet.line([[across, middle[0][1]], [across, middle[2][1]]], { width: 0.02, finish: finishes.trim })
}

function drawLampSides({ sheet, shape }: VehicleDrawing) {
  const { lamps, length } = shape.body
  const { rear } = lamps
  const tail = -length / 2 - 0.1
  if (shape.body.nose !== 'loaf') drawHeadlampSide({ sheet, shape })
  const edge = shape.seamAt({ isFront: false, y: rear.high }).x + 0.075
  const tailLamp: Point[] = [[tail, rear.low], [edge - 0.012, rear.low], [edge, rear.low + 0.03], [edge, rear.high - 0.04], [edge - 0.03, rear.high], [tail, rear.high]]
  sheet.fill(tailLamp, finishes.red)
  sheet.inside(tailLamp, () => drawTailLampParts({ sheet, from: tail, to: edge, low: rear.low, high: rear.high }))
  sheet.line(tailLamp, { ...seam, isClosed: true })
}

/** Red, amber and white chambers one above the other */
function drawTailLampParts({ sheet, from, to, low, high }: { sheet: PaintSheet; from: number; to: number; low: number; high: number }) {
  const span = high - low
  sheet.fill(box(from, low + span * 0.62, to, low + span * 0.8), finishes.amber)
  sheet.fill(box(from, low + span * 0.24, to, low + span * 0.4), { ...finishes.lens, colour: '#a9acac' })
  for (const share of [0.24, 0.4, 0.62, 0.8]) sheet.line([[from, low + span * share], [to, low + span * share]], { width: 0.006, finish: finishes.redDark })
  for (let y = low + 0.012; y < high; y += 0.018) sheet.line([[from, y], [to, y]], { width: 0.003, finish: { ...finishes.redDark, colour: '#5a080a' } })
}

/** Closed side of a panel van: pressed fields instead of the windows */
function drawBlindSide({ sheet, shape }: VehicleDrawing) {
  const { panes, doors, blind } = shape.body
  sheet.line([[doors[2], blind.low - 0.05], [doors[2], blind.high - 0.0]], seam)
  sheet.line([[doors[1], blind.low - 0.05], [doors[1], blind.high]], seam)
  for (const pane of [panes.middle, panes.rear]) drawPressedField({ sheet, outline: shrunk(pane, 0.03) })
}

function drawPressedField({ sheet, outline }: { sheet: PaintSheet; outline: Outline }) {
  // a raised edge around the deeper field; the relief alone makes it visible
  const field = rounded(outline, 0.05)
  sheet.line(field, { width: 0.05, finish: { ...finishes.paint, height: 0.57 }, isClosed: true })
  sheet.fill(field, { ...finishes.paint, height: 0.33 })
}

function drawFront({ sheet, shape }: VehicleDrawing) {
  const { body } = shape
  if (body.nose) return drawVanNose({ sheet, shape, nose: body.nose })
  const { bumper, grille, lamps, plates } = body
  const { inner, low, high } = lamps.front
  const bottom = body.rows[0][0]
  const edge = shape.seamAt({ isFront: true, y: (low + high) / 2 }).z
  // painted bumper on a black lower lip
  sheet.fill([[-0.03, bottom - 0.05], [1.1, bottom - 0.05], [1.1, bottom + 0.13], [0.56, bottom + 0.09], [-0.03, bottom + 0.09]], finishes.plastic)
  const pocket = rounded([[0.58, bottom + 0.12], [0.77, bottom + 0.15], [0.8, plates.front + 0.02], [0.75, plates.front + 0.05], [0.61, plates.front - 0.04]], 0.025)
  sheet.fill(pocket, finishes.black)
  sheet.fill(oval(0.69, bottom + 0.18, 0.042, 0.034), finishes.steel)
  sheet.fill(oval(0.69, bottom + 0.18, 0.035, 0.027), { ...finishes.lens, colour: '#7f878c' })
  sheet.line([[-0.03, bumper.front], [inner - 0.02, bumper.front], [edge, bumper.front], [1.1, bumper.front]], seam)
  // low air intake below the plate, slim grille between the lamps, painted beam between the two
  const intake = rounded([[-0.6, bottom + 0.11], [0.4, bottom + 0.11], [0.47, plates.front - 0.085], [-0.6, plates.front - 0.085]], 0.02)
  sheet.fill(intake, finishes.black)
  sheet.inside(intake, () => {
    for (let y = bottom + 0.14; y < plates.front - 0.09; y += 0.032) sheet.line([[-0.03, y], [0.5, y]], { width: 0.01, finish: { ...finishes.plastic, height: 0.5 } })
  })
  const wide = inner - 0.035
  const mouth = rounded([[-0.6, bumper.front + 0.035], [wide - 0.09, bumper.front + 0.035], [wide, grille.high - 0.05], [wide, grille.high], [-0.6, grille.high]], 0.015)
  sheet.fill(mouth, finishes.black)
  sheet.inside(mouth, () => {
    for (let y = grille.high - 0.05; y > bumper.front + 0.05; y -= 0.06) sheet.line([[-0.03, y], [0.6, y]], { width: 0.026, finish: finishes.printed })
  })
  drawHeadlamp({ sheet, shape })
  // lower edge of the bonnet
  sheet.line([[-0.03, high + 0.012], [1.1, high + 0.012]], seam)
  drawWindscreen({ sheet, shape })
}

/** Bonnet from above: shut line, two pressed lines and the black panel under the wipers */
function drawBonnet({ sheet, shape }: VehicleDrawing) {
  const { kind, bonnet, screen } = shape.body
  const rows = steps(12).map((t) => bonnet + (screen.foot - bonnet) * t)
  const gap = rows.map((y) => shape.pointAt({ zone: 'front', t: 0 }, y)).map(({ x, z }): Point => [x, z + 0.012])
  sheet.line(gap, seam)
  const middle = rows.map((y) => shape.pointAt({ zone: 'front', t: 1 }, y).x)
  // a car has a soft swelling here, built up in thin layers, a van a pressed line
  const ridge: [width: number, height: number][] = kind === 'car' ? [[0.14, 0.51], [0.11, 0.52], [0.08, 0.53], [0.05, 0.54]] : [[0.05, finishes.ridge.height]]
  for (const [width, height] of ridge) sheet.line([[middle[12] - 0.02, 0.5], [middle[0], 0.4]], { width, finish: { ...finishes.ridge, height } })
  const foot = steps(10).map((t) => shape.pointAt({ zone: 'front', t }, screen.foot)).map(({ x, z }): Point => [x, z])
  const corner = shape.seamAt({ isFront: true, y: screen.foot })
  const cowl: Point[] = [[corner.x, corner.z], ...foot, [foot[10][0], -0.03]]
  const ahead = kind === 'car' ? 0.03 : 0.085
  sheet.fill([...cowl.map(([x, z]): Point => [x + ahead, z]), ...cowl.toReversed().map(([x, z]): Point => [x - 0.1, z])], finishes.plastic)
  sheet.line(cowl.map(([x, z]): Point => [x + ahead - 0.04, z]), { width: 0.012, finish: finishes.plasticDeep })
}

function drawRear({ sheet, shape, isGlazed }: VehicleDrawing & { isGlazed: boolean }) {
  const { body } = shape
  const { bumper, lamps, plates, screen, blind, panes } = body
  const { low, high } = lamps.rear
  const bottom = body.rows[0][0]
  const seamZ = (y: number) => shape.seamAt({ isFront: false, y }).z
  sheet.fill(box(-0.03, bottom - 0.05, 1.1, bumper.rear), finishes.plastic)
  sheet.line([[-0.03, bumper.rear - 0.055], [1.1, bumper.rear - 0.055]], { width: 0.007, finish: finishes.plasticDeep })
  sheet.fill(rounded(box(0.6, bottom + 0.1, 0.78, bottom + 0.14), 0.01), finishes.red)
  // doors: a narrow frame stays around them
  const top = screen.top - 0.015
  const frame: Point[] = [[-0.03, bumper.rear + 0.035], [seamZ(low) - 0.075, bumper.rear + 0.035], [seamZ(low) - 0.105, high], [seamZ(top) - 0.045, top - 0.06], [seamZ(top) - 0.09, top], [-0.03, top]]
  sheet.line(frame, seam)
  const [paneLow, paneHigh] = [panes.middle[0][1], panes.middle[2][1] - 0.02]
  if (isGlazed) {
    sheet.fill(rounded(box(-0.4, plates.rear - 0.085, 0.31, plates.rear + 0.1), 0.02), { ...finishes.recess, height: 0.36 })
    const wide = [seamZ(paneLow) - 0.16, seamZ(paneHigh) - 0.13]
    const pane = rounded([[-0.4, paneLow], [wide[0], paneLow], [wide[1], paneHigh], [-0.4, paneHigh]], 0.06)
    sheet.line(pane, { width: 0.06, finish: finishes.trim, isClosed: true })
    sheet.fill(pane, finishes.glass)
    sheet.line([[-0.03, paneLow + 0.012], [0.42, paneLow + 0.03]], { width: 0.014, finish: { ...finishes.black, height: 0.62 } })
    sheet.fill(oval(0, paneLow - 0.005, 0.035, 0.03), finishes.plastic)
    sheet.line([[-0.03, blind.low - 0.075], [seamZ(1.1) - 0.13, blind.low - 0.075]], { width: 0.014, finish: finishes.recess })
  } else {
    sheet.line([[0, bumper.rear + 0.035], [0, top]], { width: 0.011, finish: finishes.gap })
    drawPressedField({ sheet, outline: [[0.09, paneLow], [seamZ(paneLow) - 0.17, paneLow], [seamZ(paneHigh) - 0.15, paneHigh], [0.09, paneHigh]] })
    drawPressedField({ sheet, outline: [[0.09, plates.rear + 0.15], [seamZ(1) - 0.17, plates.rear + 0.15], [seamZ(1) - 0.17, blind.low - 0.06], [0.09, blind.low - 0.06]] })
    sheet.fill(rounded(box(0.03, blind.low - 0.045, 0.16, blind.low - 0.01), 0.01), finishes.plastic)
  }
  sheet.fill(rounded(box(-0.2, top + 0.008, 0.16, top + 0.03), 0.008), finishes.red)
  // upright lamp at the corner
  const inner = seamZ(low) - 0.062
  const lamp: Point[] = [[inner, low], [1.1, low], [1.1, high], [inner + 0.01, high], [inner - 0.006, high - 0.03]]
  sheet.fill(lamp, finishes.red)
  sheet.inside(lamp, () => drawTailLampParts({ sheet, from: inner - 0.02, to: 1.1, low, high }))
  sheet.line(lamp, { ...seam, isClosed: true })
}

/** Lengthwise ribs that stiffen the roof */
function drawRoof({ sheet, shape }: VehicleDrawing) {
  const { length } = shape.body
  for (const z of [0.12, 0.36, 0.6]) sheet.line([[-length / 2 + 0.42, z], [length * 0.05, z]], { width: 0.06, finish: finishes.ridge })
}

/** Tyre wall and a plain cover with round holes; one unit is the radius of the tyre */
function drawWheel({ sheet, shape }: VehicleDrawing) {
  const { rim, radius } = shape.body.wheel
  const r = rim / radius
  sheet.fill(box(-1.02, -1.02, 1.02, 1.02), finishes.rubber)
  sheet.line(oval(0, 0, r + (1 - r) * 0.55, r + (1 - r) * 0.55), { width: 0.02, finish: finishes.rubberMark, isClosed: true })
  sheet.fill(oval(0, 0, r, r), finishes.rim)
  sheet.line(oval(0, 0, r * 0.875, r * 0.875), { width: 0.012, finish: finishes.black, isClosed: true })
  const holes = 10
  for (let i = 0; i < holes; i++) {
    const angle = ((i + 0.5) / holes) * Math.PI * 2
    const at = (distance: number, turn: number): Point => [Math.cos(angle + turn) * distance * r, Math.sin(angle + turn) * distance * r]
    sheet.fill([at(0.62, -0.13), at(0.79, -0.17), at(0.82, 0), at(0.79, 0.17), at(0.62, 0.13), at(0.6, 0)], finishes.black)
  }
  sheet.line(oval(0, 0, r * 0.45, r * 0.45), { width: 0.01, finish: { ...finishes.rim, colour: '#5f6266', height: 0.4 }, isClosed: true })
  sheet.fill(oval(0, 0, r * 0.26, r * 0.26), { ...finishes.rim, colour: '#777a7e' })
  sheet.line(oval(0, 0, r * 0.27, r * 0.27), { width: 0.012, finish: finishes.black, isClosed: true })
}

