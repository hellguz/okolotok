import type { RoadSignCell } from './road-sign-cells'

type Pen = CanvasRenderingContext2D
type Points = [number, number][]
type Arrow = 'left' | 'right' | 'both'

const size = 256
const half = size / 2
const [white, red, blue, black, yellow, green, back] = ['#f2f2ee', '#c1121c', '#154889', '#111111', '#f2b800', '#1f6b43', '#8b9092']

/** Traffic signs of the German road rules, drawn by ourselves, each in a square of 256 pixels; plates below a sign fill only the upper half */
export const germanSignDrawings: [RoadSignCell, (pen: Pen) => void][] = [
  ['pedestrian-zone', drawPedestrianZone], ['pedestrian-zone-end', drawPedestrianZoneEnd], ['footpath', drawFootpath], ['shared-path', drawSharedPath],
  ['no-vehicles', drawNoVehicles], ['limited-stopping', drawLimitedStopping], ['zone-30', drawZone30], ['one-way', drawOneWay],
  ['german-crossing', drawGermanCrossing], ['german-stop', drawGermanStop], ['priority-road', drawPriorityRoad], ['stop', drawStop], ['calm-zone', drawCalmZone],
  ['bikes-free', drawBikesFree], ['deliveries-free', drawDeliveriesFree], ['half-back', drawHalfBack], ['diamond-back', drawDiamondBack],
  ['no-stopping-left', (pen) => drawNoStopping({ pen, arrow: 'left' })], ['no-stopping-right', (pen) => drawNoStopping({ pen, arrow: 'right' })], ['no-stopping-both', (pen) => drawNoStopping({ pen, arrow: 'both' })],
  ['limited-stopping-left', (pen) => drawLimitedWithArrow({ pen, arrow: 'left' })], ['limited-stopping-right', (pen) => drawLimitedWithArrow({ pen, arrow: 'right' })], ['limited-stopping-both', (pen) => drawLimitedWithArrow({ pen, arrow: 'both' })],
  ['speed-30', (pen) => drawSpeed({ pen, text: '30' })], ['speed-20', (pen) => drawSpeed({ pen, text: '20' })], ['taxi-stand', drawTaxiStand], ['dead-end', drawDeadEnd], ['calm-zone-end', drawCalmZoneEnd],
  ['straight-only', drawStraightOnly], ['right-only', drawRightOnly], ['keep-right', drawKeepRight], ['straight-or-right', drawStraightOrRight], ['bus-lane', drawBusLane], ['cycle-track', drawCycleTrack],
  ['signals-ahead', drawSignalsAhead], ['pedestrians-warning', drawPedestriansWarning], ['cycles-free', drawCyclesFree],
  ['fire-access', (pen) => drawWords({ pen, words: ['Feuerwehr-', 'zufahrt'] })], ['monday-morning', (pen) => drawWords({ pen, words: ['Mo', '7 – 9 h'] })], ['ticket-only', (pen) => drawWords({ pen, words: ['mit', 'Parkschein'] })],
  ['residents', (pen) => drawWords({ pen, words: ['Bewohner mit', 'Parkausweis'] })], ['half-hour', (pen) => drawWords({ pen, words: ['0,5 Std.'] })], ['taxi-free', (pen) => drawWords({ pen, words: ['TAXI', 'frei'] })],
]

function disc({ pen, x = half, y = half, radius, colour }: { pen: Pen; x?: number; y?: number; radius: number; colour: string }) {
  pen.fillStyle = colour
  pen.beginPath()
  pen.arc(x, y, radius, 0, Math.PI * 2)
  pen.fill()
}

function shape({ pen, points, colour }: { pen: Pen; points: Points; colour: string }) {
  pen.fillStyle = colour
  pen.beginPath()
  points.forEach(([x, y], i) => (i === 0 ? pen.moveTo(x, y) : pen.lineTo(x, y)))
  pen.closePath()
  pen.fill()
}

function line({ pen, points, wide, colour }: { pen: Pen; points: Points; wide: number; colour: string }) {
  pen.strokeStyle = colour
  pen.lineWidth = wide
  pen.lineCap = 'round'
  pen.lineJoin = 'round'
  pen.beginPath()
  points.forEach(([x, y], i) => (i === 0 ? pen.moveTo(x, y) : pen.lineTo(x, y)))
  pen.stroke()
}

/** Plate with a thin rim and round corners */
function plate({ pen, height = size, colour, rim }: { pen: Pen; height?: number; colour: string; rim: string }) {
  for (const [inset, paint] of [[2, rim], [8, colour]] as const) {
    pen.fillStyle = paint
    pen.beginPath()
    pen.roundRect(inset, inset, size - inset * 2, height - inset * 2, 14)
    pen.fill()
  }
}

function write({ pen, text, y, tall, colour, x = half, widest = 220 }: { pen: Pen; text: string; y: number; tall: number; colour: string; x?: number; widest?: number }) {
  pen.fillStyle = colour
  pen.font = `700 ${tall}px "Bahnschrift", "Arial Narrow", Arial, sans-serif`
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pen.fillText(text, x, y, widest)
}

/** Walking adult who holds a child by the hand; the drawing is one unit high from its feet */
function walkers({ pen, x, y, tall, colour }: { pen: Pen; x: number; y: number; tall: number; colour: string }) {
  walker({ pen, x: x - tall * 0.12, y, tall, colour, isSkirt: true })
  walker({ pen, x: x + tall * 0.33, y, tall: tall * 0.62, colour, isSkirt: false })
  line({ pen, points: [[x - tall * 0.02, y - tall * 0.6], [x + tall * 0.13, y - tall * 0.42], [x + tall * 0.27, y - tall * 0.42]], wide: tall * 0.055, colour })
}

function walker({ pen, x, y, tall, colour, isSkirt }: { pen: Pen; x: number; y: number; tall: number; colour: string; isSkirt: boolean }) {
  const at = ([u, v]: [number, number]): [number, number] => [x + u * tall, y - v * tall]
  const wide = tall * 0.085
  disc({ pen, x: x + tall * 0.01, y: y - tall * 0.92, radius: tall * 0.085, colour })
  shape({ pen, colour, points: (isSkirt ? [[-0.09, 0.8], [0.09, 0.8], [0.12, 0.6], [0.16, 0.34], [-0.17, 0.34], [-0.1, 0.58]] : [[-0.1, 0.8], [0.1, 0.8], [0.09, 0.42], [-0.09, 0.42]]).map(([u, v]) => at([u, v])) })
  line({ pen, colour, wide, points: [at([0.05, 0.42]), at([0.1, 0.22]), at([0.18, 0.05]), at([0.24, 0.05])] })
  line({ pen, colour, wide, points: [at([-0.05, 0.42]), at([-0.08, 0.24]), at([-0.2, 0.06]), at([-0.16, 0.03])] })
  line({ pen, colour, wide: wide * 0.75, points: [at([-0.08, 0.76]), at([-0.19, 0.58]), at([-0.16, 0.44])] })
}

function bicycle({ pen, x, y, wide, colour }: { pen: Pen; x: number; y: number; wide: number; colour: string }) {
  const at = ([u, v]: [number, number]): [number, number] => [x + u * wide, y - v * wide]
  const thick = wide * 0.045
  for (const u of [-0.3, 0.3]) {
    pen.strokeStyle = colour
    pen.lineWidth = thick
    pen.beginPath()
    pen.arc(x + u * wide, y - wide * 0.19, wide * 0.17, 0, Math.PI * 2)
    pen.stroke()
  }
  line({ pen, colour, wide: thick, points: [at([-0.3, 0.19]), at([-0.14, 0.44]), at([0.2, 0.44]), at([-0.03, 0.18]), at([-0.3, 0.19])] })
  line({ pen, colour, wide: thick, points: [at([-0.03, 0.18]), at([-0.17, 0.52])] })
  line({ pen, colour, wide: thick, points: [at([0.3, 0.19]), at([0.18, 0.56]), at([0.27, 0.58])] })
  line({ pen, colour, wide: thick * 1.5, points: [at([-0.23, 0.53]), at([-0.11, 0.53])] })
}

function drawPedestrianZone(pen: Pen) {
  plate({ pen, colour: white, rim: '#c9cac6' })
  disc({ pen, y: 100, radius: 84, colour: blue })
  walkers({ pen, x: 118, y: 158, tall: 116, colour: white })
  write({ pen, text: 'ZONE', y: 220, tall: 52, colour: black })
}

function drawPedestrianZoneEnd(pen: Pen) {
  plate({ pen, colour: white, rim: '#c9cac6' })
  disc({ pen, y: 100, radius: 84, colour: '#8d9296' })
  walkers({ pen, x: 118, y: 158, tall: 116, colour: white })
  write({ pen, text: 'ZONE', y: 220, tall: 52, colour: '#8d9296' })
  for (const shift of [-24, -12, 0, 12, 24]) line({ pen, points: [[30 + shift, 226], [226 + shift, 30]], wide: 4, colour: black })
}

function drawFootpath(pen: Pen) {
  disc({ pen, radius: 126, colour: white })
  disc({ pen, radius: 121, colour: blue })
  walkers({ pen, x: 116, y: 206, tall: 164, colour: white })
}

function drawSharedPath(pen: Pen) {
  disc({ pen, radius: 126, colour: white })
  disc({ pen, radius: 121, colour: blue })
  walkers({ pen, x: 120, y: 116, tall: 92, colour: white })
  pen.fillStyle = white
  pen.fillRect(14, 126, 228, 6)
  bicycle({ pen, x: 128, y: 214, wide: 134, colour: white })
}

function drawNoVehicles(pen: Pen) {
  disc({ pen, radius: 126, colour: white })
  disc({ pen, radius: 122, colour: red })
  disc({ pen, radius: 94, colour: white })
}

function drawLimitedStopping(pen: Pen) {
  disc({ pen, radius: 126, colour: white })
  disc({ pen, radius: 122, colour: red })
  disc({ pen, radius: 98, colour: blue })
  line({ pen, points: [[60, 60], [196, 196]], wide: 24, colour: red })
}

function drawZone30(pen: Pen) {
  plate({ pen, colour: white, rim: '#c9cac6' })
  disc({ pen, y: 100, radius: 84, colour: red })
  disc({ pen, y: 100, radius: 66, colour: white })
  write({ pen, text: '30', y: 106, tall: 92, colour: black, widest: 112 })
  write({ pen, text: 'ZONE', y: 220, tall: 52, colour: black })
}

function drawOneWay(pen: Pen) {
  plate({ pen, height: 100, colour: blue, rim: white })
  shape({ pen, colour: white, points: [[20, 34], [178, 34], [178, 14], [240, 50], [178, 86], [178, 66], [20, 66]] })
  write({ pen, text: 'Einbahnstraße', y: 52, tall: 25, colour: blue, x: 100, widest: 148 })
}

function drawGermanCrossing(pen: Pen) {
  plate({ pen, colour: blue, rim: white })
  shape({ pen, points: [[128, 26], [234, 218], [22, 218]], colour: white })
  walker({ pen, x: 126, y: 196, tall: 118, colour: black, isSkirt: false })
  for (const x of [48, 84, 146, 182]) shape({ pen, points: [[x + 8, 198], [x + 26, 198], [x + 24, 212], [x, 212]], colour: black })
}

function drawGermanStop(pen: Pen) {
  disc({ pen, radius: 126, colour: yellow })
  disc({ pen, radius: 118, colour: green })
  disc({ pen, radius: 94, colour: yellow })
  write({ pen, text: 'H', y: 136, tall: 150, colour: green })
}

function drawPriorityRoad(pen: Pen) {
  shape({ pen, points: [[128, 4], [252, 128], [128, 252], [4, 128]], colour: '#b9bab6' })
  shape({ pen, points: [[128, 9], [247, 128], [128, 247], [9, 128]], colour: white })
  shape({ pen, points: [[128, 44], [212, 128], [128, 212], [44, 128]], colour: yellow })
}

function drawStop(pen: Pen) {
  for (const [radius, colour] of [[134, white], [126, red]] as const) shape({ pen, colour, points: Array.from({ length: 8 }, (_, i): [number, number] => [half + Math.sin(((i + 0.5) / 4) * Math.PI) * radius, half + Math.cos(((i + 0.5) / 4) * Math.PI) * radius]) })
  write({ pen, text: 'STOP', y: 134, tall: 92, colour: white })
}

/** Houses, a car and people who play: street where all share the road */
function drawCalmZone(pen: Pen) {
  plate({ pen, colour: blue, rim: white })
  walkers({ pen, x: 64, y: 208, tall: 128, colour: white })
  disc({ pen, x: 142, y: 196, radius: 11, colour: white })
  shape({ pen, points: [[150, 34], [196, 14], [242, 34], [242, 118], [150, 118]], colour: white })
  for (const [x, y] of [[164, 48], [206, 48], [164, 82]] as const) shape({ pen, points: [[x, y], [x + 20, y], [x + 20, y + 20], [x, y + 20]], colour: blue })
  shape({ pen, points: [[206, 82], [226, 82], [226, 118], [206, 118]], colour: blue })
  shape({ pen, points: [[166, 172], [172, 152], [180, 136], [218, 136], [230, 154], [240, 158], [240, 178], [166, 178]], colour: white })
  for (const x of [182, 224]) disc({ pen, x, y: 178, radius: 10, colour: white })
}

function drawBikesFree(pen: Pen) {
  plate({ pen, height: half, colour: white, rim: black })
  bicycle({ pen, x: 128, y: 68, wide: 92, colour: black })
  write({ pen, text: '20 – 9 h frei', y: 98, tall: 36, colour: black })
}

function drawDeliveriesFree(pen: Pen) {
  plate({ pen, height: half, colour: white, rim: black })
  write({ pen, text: 'Lieferverkehr', y: 40, tall: 36, colour: black })
  write({ pen, text: 'frei', y: 86, tall: 38, colour: black })
}

function drawHalfBack(pen: Pen) {
  plate({ pen, height: 100, colour: back, rim: back })
}

function drawDiamondBack(pen: Pen) {
  shape({ pen, points: [[128, 4], [252, 128], [128, 252], [4, 128]], colour: back })
}

function drawNoStopping({ pen, arrow }: { pen: Pen; arrow?: Arrow }) {
  disc({ pen, radius: 126, colour: white })
  disc({ pen, radius: 122, colour: red })
  disc({ pen, radius: 98, colour: blue })
  for (const points of [[[60, 60], [196, 196]], [[196, 60], [60, 196]]] satisfies Points[]) line({ pen, points, wide: 24, colour: red })
  if (arrow) drawKerbArrow({ pen, arrow })
}

function drawLimitedWithArrow({ pen, arrow }: { pen: Pen; arrow: Arrow }) {
  drawLimitedStopping(pen)
  drawKerbArrow({ pen, arrow })
}

/** Small white arrow to the side on which the rule holds */
function drawKerbArrow({ pen, arrow }: { pen: Pen; arrow: Arrow }) {
  line({ pen, points: [[82, half], [174, half]], wide: 13, colour: white })
  if (arrow !== 'right') shape({ pen, points: [[54, half], [88, half - 24], [88, half + 24]], colour: white })
  if (arrow !== 'left') shape({ pen, points: [[202, half], [168, half - 24], [168, half + 24]], colour: white })
}

function drawSpeed({ pen, text }: { pen: Pen; text: string }) {
  drawNoVehicles(pen)
  write({ pen, text, y: 136, tall: 134, colour: black, widest: 156 })
}

function drawTaxiStand(pen: Pen) {
  drawNoStopping({ pen })
  write({ pen, text: 'TAXI', y: 134, tall: 74, colour: white, widest: 170 })
}

function drawDeadEnd(pen: Pen) {
  plate({ pen, colour: blue, rim: white })
  shape({ pen, points: [[108, 92], [148, 92], [148, 226], [108, 226]], colour: white })
  shape({ pen, points: [[56, 48], [200, 48], [200, 92], [56, 92]], colour: red })
}

function drawCalmZoneEnd(pen: Pen) {
  drawCalmZone(pen)
  line({ pen, points: [[26, 230], [230, 26]], wide: 20, colour: red })
}

function blueDisc(pen: Pen) {
  disc({ pen, radius: 126, colour: white })
  disc({ pen, radius: 121, colour: blue })
}

function drawStraightOnly(pen: Pen) {
  blueDisc(pen)
  shape({ pen, colour: white, points: [[110, 214], [146, 214], [146, 108], [184, 108], [128, 36], [72, 108], [110, 108]] })
}

function drawRightOnly(pen: Pen) {
  blueDisc(pen)
  shape({ pen, colour: white, points: [[74, 206], [110, 206], [110, 132], [150, 132], [150, 168], [220, 114], [150, 60], [150, 96], [74, 96]] })
}

function drawKeepRight(pen: Pen) {
  blueDisc(pen)
  shape({ pen, colour: white, points: [[62, 88], [88, 62], [160, 134], [186, 108], [194, 194], [108, 186], [134, 160]] })
}

function drawStraightOrRight(pen: Pen) {
  blueDisc(pen)
  shape({ pen, colour: white, points: [[80, 218], [110, 218], [110, 164], [158, 164], [158, 192], [220, 149], [158, 106], [158, 134], [110, 134], [110, 98], [138, 98], [95, 36], [52, 98], [80, 98]] })
}

function drawBusLane(pen: Pen) {
  blueDisc(pen)
  shape({ pen, colour: white, points: [[34, 92], [222, 92], [226, 168], [34, 168]] })
  for (const x of [48, 88, 128, 168]) shape({ pen, colour: blue, points: [[x, 104], [x + 32, 104], [x + 32, 130], [x, 130]] })
  for (const x of [78, 180]) disc({ pen, x, y: 170, radius: 17, colour: white })
}

function drawCycleTrack(pen: Pen) {
  blueDisc(pen)
  bicycle({ pen, x: 128, y: 176, wide: 186, colour: white })
}

function warning(pen: Pen) {
  shape({ pen, points: [[4, 238], [252, 238], [128, 20]], colour: red })
  shape({ pen, points: [[44, 215], [212, 215], [128, 68]], colour: white })
}

function drawSignalsAhead(pen: Pen) {
  warning(pen)
  shape({ pen, points: [[108, 112], [148, 112], [148, 208], [108, 208]], colour: black })
  for (const [y, colour] of [[129, red], [160, yellow], [191, green]] as const) disc({ pen, y, radius: 12, colour })
}

function drawPedestriansWarning(pen: Pen) {
  warning(pen)
  walker({ pen, x: 126, y: 208, tall: 104, colour: black, isSkirt: false })
}

function drawCyclesFree(pen: Pen) {
  plate({ pen, height: half, colour: white, rim: black })
  bicycle({ pen, x: 76, y: 98, wide: 104, colour: black })
  write({ pen, text: 'frei', y: 68, tall: 54, colour: black, x: 186, widest: 90 })
}

/** Plate with one or two lines of words */
function drawWords({ pen, words }: { pen: Pen; words: string[] }) {
  plate({ pen, height: half, colour: white, rim: black })
  words.forEach((text, i) => write({ pen, text, y: words.length > 1 ? 42 + i * 46 : 68, tall: words.length > 1 ? 42 : 56, colour: black }))
}
