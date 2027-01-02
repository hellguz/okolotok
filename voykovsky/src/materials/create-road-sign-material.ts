import { CanvasTexture, MeshStandardNodeMaterial, SRGBColorSpace } from 'three/webgpu'
import { texture } from 'three/tsl'
import { local } from '../place/local'
import { laterPictures } from '../textures/later-pictures'
import { germanSignDrawings } from './german-sign-drawings'
import { moscowSignDrawings } from './moscow-sign-drawings'
import { roadSignCells, roadSignGrid, type RoadSignCell } from './road-sign-cells'
import { mipBias } from './mip-bias'

const size = 256
const half = size / 2
const white = '#f2f2ee'
const red = '#c4241c'
const blue = '#1550a5'
const back = '#8b9092'

/** Standard Russian signs in one texture: crossing 5.19, bus stop 5.16, no stopping 3.27, no entry 3.1, give way 2.4, speed limits 3.24, bump ahead 1.17, end of a living zone 5.22 and parking 6.4 with the plate 8.6.1 for cars along the kerb */
export function createRoadSignMaterial() {
  const canvas = document.createElement('canvas')
  canvas.width = size * roadSignGrid.columns
  canvas.height = size * roadSignGrid.rows
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No 2D canvas for the road signs')
  drawCrossing(context)
  drawBusStop(context)
  drawIn({ context, name: 'no-stopping', draw: drawNoStopping })
  drawIn({ context, name: 'no-entry', draw: drawNoEntry })
  drawIn({ context, name: 'give-way', draw: drawGiveWay })
  drawIn({ context, name: 'speed-60', draw: drawSpeed, text: String(local.speeds[0]) })
  drawIn({ context, name: 'speed-80', draw: drawSpeed, text: String(local.speeds[1]) })
  drawIn({ context, name: 'round-back', draw: drawRoundBack })
  drawIn({ context, name: 'triangle-back', draw: drawTriangleBack })
  drawIn({ context, name: 'bump-ahead', draw: drawBumpAhead })
  drawIn({ context, name: 'living-zone-end', draw: drawLivingZoneEnd })
  drawIn({ context, name: 'warning-back', draw: drawWarningBack })
  drawIn({ context, name: 'square-back', draw: drawSquareBack })
  drawIn({ context, name: 'parking', draw: drawParking })
  drawIn({ context, name: 'parallel-parking', draw: drawParallelParking })
  for (const [name, draw] of [...germanSignDrawings, ...moscowSignDrawings]) drawIn({ context, name, draw })
  const map = new CanvasTexture(canvas)
  laterPictures.push({ map, kind: 'sheet' })
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const material = new MeshStandardNodeMaterial({ roughness: 0.4, alphaTest: 0.5 })
  material.colorNode = texture(map).bias(mipBias)
  return material
}

function drawIn({ context, name, draw, text = '' }: { context: CanvasRenderingContext2D; name: RoadSignCell; draw: (context: CanvasRenderingContext2D, text: string) => void; text?: string }) {
  const cell = roadSignCells[name]
  context.save()
  context.translate((cell % roadSignGrid.columns) * size, Math.floor(cell / roadSignGrid.columns) * size)
  draw(context, text)
  context.restore()
}

function fillDisc({ context, radius, colour }: { context: CanvasRenderingContext2D; radius: number; colour: string }) {
  context.fillStyle = colour
  context.beginPath()
  context.arc(half, half, radius, 0, Math.PI * 2)
  context.fill()
}

function drawNoStopping(context: CanvasRenderingContext2D) {
  fillDisc({ context, radius: 126, colour: red })
  fillDisc({ context, radius: 96, colour: blue })
  context.strokeStyle = red
  context.lineWidth = 26
  drawLimbs(context, [[[60, 60], [196, 196]], [[196, 60], [60, 196]]])
}

function drawNoEntry(context: CanvasRenderingContext2D) {
  fillDisc({ context, radius: 126, colour: red })
  context.fillStyle = white
  context.fillRect(40, 104, 176, 48)
}

function drawGiveWay(context: CanvasRenderingContext2D) {
  context.fillStyle = red
  fillShape(context, [[4, 18], [252, 18], [128, 236]])
  context.fillStyle = white
  fillShape(context, [[50, 44], [206, 44], [128, 182]])
}

function drawSpeed(context: CanvasRenderingContext2D, text: string) {
  fillDisc({ context, radius: 126, colour: red })
  fillDisc({ context, radius: 98, colour: white })
  context.fillStyle = '#111111'
  context.font = '700 118px "Segoe UI", Arial, sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text, half, half + 8)
}

function drawRoundBack(context: CanvasRenderingContext2D) {
  fillDisc({ context, radius: 126, colour: back })
}

function drawTriangleBack(context: CanvasRenderingContext2D) {
  context.fillStyle = back
  fillShape(context, [[4, 18], [252, 18], [128, 236]])
}

function drawBumpAhead(context: CanvasRenderingContext2D) {
  context.fillStyle = red
  fillShape(context, [[4, 238], [252, 238], [128, 20]])
  context.fillStyle = white
  fillShape(context, [[46, 214], [210, 214], [128, 70]])
  context.fillStyle = '#111111'
  context.fillRect(78, 190, 100, 9)
  context.beginPath()
  context.arc(half, 192, 30, Math.PI, 0)
  context.fill()
}

function drawWarningBack(context: CanvasRenderingContext2D) {
  context.fillStyle = back
  fillShape(context, [[4, 238], [252, 238], [128, 20]])
}

function drawSquareBack(context: CanvasRenderingContext2D) {
  context.fillStyle = back
  context.fillRect(4, 4, 248, 248)
}

function drawParking(context: CanvasRenderingContext2D) {
  context.fillStyle = white
  context.fillRect(4, 4, 248, 248)
  context.fillStyle = blue
  context.fillRect(10, 10, 236, 236)
  context.fillStyle = white
  context.font = '700 210px Arial, sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText('P', half + 4, half + 12)
}

/** Only the upper half of the cell: a car from behind at the kerb */
function drawParallelParking(context: CanvasRenderingContext2D) {
  context.fillStyle = '#111111'
  context.fillRect(4, 4, 248, 120)
  context.fillStyle = white
  context.fillRect(10, 10, 236, 108)
  context.fillStyle = '#111111'
  context.fillRect(10, 106, 118, 12)
  fillShape(context, [[106, 30], [150, 30], [162, 58], [94, 58]])
  context.fillRect(88, 56, 80, 32)
  context.fillRect(94, 86, 14, 14)
  context.fillRect(148, 86, 14, 14)
  context.fillStyle = white
  fillShape(context, [[111, 36], [145, 36], [152, 54], [104, 54]])
}

function drawLivingZoneEnd(context: CanvasRenderingContext2D) {
  context.fillStyle = blue
  context.fillRect(4, 4, 248, 248)
  context.fillStyle = white
  context.fillRect(150, 100, 74, 70)
  fillShape(context, [[140, 100], [234, 100], [187, 56]])
  context.fillRect(28, 196, 200, 8)
  context.fillRect(40, 148, 62, 26)
  context.fillRect(54, 130, 34, 20)
  fillDisc({ context, radius: 11, colour: white })
  context.fillRect(119, 140, 18, 48)
  context.strokeStyle = red
  context.lineWidth = 20
  drawLimbs(context, [[[18, 238], [238, 18]]])
}

function drawCrossing(context: CanvasRenderingContext2D) {
  context.fillStyle = '#d6e22a'
  context.fillRect(0, 0, size, size)
  context.fillStyle = '#1550a5'
  context.fillRect(24, 24, 208, 208)
  context.fillStyle = '#ffffff'
  fillShape(context, [[128, 44], [216, 208], [40, 208]])
  context.fillStyle = '#111111'
  context.beginPath()
  context.arc(132, 92, 11, 0, Math.PI * 2)
  context.fill()
  context.strokeStyle = '#111111'
  context.lineWidth = 11
  context.lineCap = 'round'
  drawLimbs(context, [[[130, 108], [126, 146], [146, 184]], [[126, 146], [104, 184]], [[128, 114], [106, 136]], [[130, 114], [150, 134]]])
  for (const x of [72, 104, 136, 168]) context.fillRect(x, 194, 18, 8)
}

function drawBusStop(context: CanvasRenderingContext2D) {
  context.fillStyle = '#1550a5'
  context.fillRect(size, 0, size, size)
  context.fillStyle = '#ffffff'
  context.fillRect(size + 48, 40, 160, 176)
  context.fillStyle = '#111111'
  context.fillRect(size + 76, 74, 104, 92)
  context.fillRect(size + 84, 166, 18, 18)
  context.fillRect(size + 154, 166, 18, 18)
  context.fillStyle = '#ffffff'
  context.fillRect(size + 86, 86, 84, 40)
}

function drawLimbs(context: CanvasRenderingContext2D, limbs: number[][][]) {
  for (const limb of limbs) {
    context.beginPath()
    limb.forEach(([x, y], i) => (i === 0 ? context.moveTo(x, y) : context.lineTo(x, y)))
    context.stroke()
  }
}

function fillShape(context: CanvasRenderingContext2D, points: number[][]) {
  context.beginPath()
  points.forEach(([x, y], i) => (i === 0 ? context.moveTo(x, y) : context.lineTo(x, y)))
  context.closePath()
  context.fill()
}
