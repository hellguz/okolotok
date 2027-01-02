import type { RoadSignCell } from './road-sign-cells'

type Pen = CanvasRenderingContext2D

const size = 256
const [white, blue, black] = ['#f2f2ee', '#1550a5', '#111111']

/** Signs of the centre of Moscow after photos of 2021 and 2026, each in a square of 256 pixels; the plate of the tow truck fills only the upper half */
export const moscowSignDrawings: [RoadSignCell, (pen: Pen) => void][] = [['one-way-ahead', drawOneWayAhead], ['pedestrian-area', drawPedestrianArea], ['paid-parking', drawPaidParking], ['tow-away', drawTowAway]]

function plate({ pen, height = size, colour, rim }: { pen: Pen; height?: number; colour: string; rim: string }) {
  pen.fillStyle = rim
  pen.beginPath()
  pen.roundRect(2, 2, size - 4, height - 4, 16)
  pen.fill()
  pen.fillStyle = colour
  pen.beginPath()
  pen.roundRect(9, 9, size - 18, height - 18, 12)
  pen.fill()
}

function shape({ pen, points, colour }: { pen: Pen; points: [number, number][]; colour: string }) {
  pen.fillStyle = colour
  pen.beginPath()
  points.forEach(([x, y], i) => (i === 0 ? pen.moveTo(x, y) : pen.lineTo(x, y)))
  pen.closePath()
  pen.fill()
}

function write({ pen, text, x, y, tall, colour }: { pen: Pen; text: string; x: number; y: number; tall: number; colour: string }) {
  pen.fillStyle = colour
  pen.font = `700 ${tall}px Arial, sans-serif`
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pen.fillText(text, x, y)
}

function drawOneWayAhead(pen: Pen) {
  plate({ pen, colour: blue, rim: white })
  shape({ pen, colour: white, points: [[128, 30], [184, 112], [147, 112], [147, 226], [109, 226], [109, 112], [72, 112]] })
}

/** A walking man in a blue disc above the word */
function drawPedestrianArea(pen: Pen) {
  plate({ pen, colour: white, rim: '#8e9294' })
  write({ pen, text: 'ЗОНА', x: 128, y: 44, tall: 52, colour: black })
  pen.fillStyle = blue
  pen.beginPath()
  pen.arc(128, 158, 82, 0, Math.PI * 2)
  pen.fill()
  pen.fillStyle = white
  pen.beginPath()
  pen.arc(132, 102, 11, 0, Math.PI * 2)
  pen.fill()
  shape({ pen, colour: white, points: [[118, 116], [142, 116], [146, 160], [116, 160]] })
  shape({ pen, colour: white, points: [[118, 158], [132, 158], [118, 192], [102, 222], [90, 216], [106, 188]] })
  shape({ pen, colour: white, points: [[130, 158], [146, 158], [150, 186], [166, 216], [154, 222], [136, 190]] })
  shape({ pen, colour: white, points: [[120, 118], [126, 128], [104, 152], [96, 146]] })
  shape({ pen, colour: white, points: [[140, 118], [150, 138], [168, 146], [164, 156], [142, 148]] })
}

/** The letter with the three coins of a paid place */
function drawPaidParking(pen: Pen) {
  plate({ pen, colour: blue, rim: white })
  write({ pen, text: 'P', x: 128, y: 104, tall: 186, colour: white })
  for (const [i, value] of ['10', '15', '20'].entries()) {
    pen.fillStyle = white
    pen.beginPath()
    pen.arc(74 + i * 54, 212, 24, 0, Math.PI * 2)
    pen.fill()
    write({ pen, text: value, x: 74 + i * 54, y: 214, tall: 26, colour: blue })
  }
}

/** A car on the hook of a tow truck */
function drawTowAway(pen: Pen) {
  plate({ pen, height: size / 2, colour: white, rim: black })
  shape({ pen, colour: black, points: [[22, 54], [52, 54], [62, 74], [118, 74], [118, 92], [22, 92]] })
  shape({ pen, colour: black, points: [[74, 74], [124, 26], [132, 32], [92, 74]] })
  shape({ pen, colour: black, points: [[140, 52], [154, 34], [196, 48], [214, 70], [232, 80], [228, 96], [136, 68]] })
  pen.fillStyle = black
  for (const [x, y] of [[40, 94], [98, 94], [156, 78], [210, 96]]) {
    pen.beginPath()
    pen.arc(x, y, 10, 0, Math.PI * 2)
    pen.fill()
  }
}
