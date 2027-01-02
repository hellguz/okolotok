import { CanvasTexture, DoubleSide, MeshStandardNodeMaterial, SRGBColorSpace } from 'three/webgpu'
import { texture } from 'three/tsl'
import { findWord } from '../place/find-word'
import { laterPictures } from '../textures/later-pictures'
import { advertDesigns, advertSheet, type AdvertDesign, type AdvertScene, type AdvertShape } from './advert-designs'
import { placeAdvert } from './place-advert'
import { mipBias } from './mip-bias'

interface Frame { context: CanvasRenderingContext2D; width: number; height: number; colours: AdvertDesign['colours'] }

const shapes: AdvertShape[] = ['wide', 'tall']
const scenes: Record<AdvertScene, (frame: Frame) => void> = { lawn: drawLawn, portrait: drawPortrait, stripes: drawStripes, skyline: drawSkyline, product: drawProduct, plain: drawPlain, stage: drawStage, sun: drawSun, room: drawRoom }

/** All posters of the billboards, shelters and advert columns in one texture, drawn from short recipes */
export function createAdvertMaterial() {
  const canvas = document.createElement('canvas')
  canvas.width = advertSheet.width
  canvas.height = advertSheet.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No 2D canvas for the adverts')
  for (const shape of shapes) advertDesigns[shape].forEach((design, index) => drawAdvert({ context, shape, index, design }))
  const map = new CanvasTexture(canvas)
  laterPictures.push({ map, kind: 'sheet' })
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const material = new MeshStandardNodeMaterial({ roughness: 0.55, side: DoubleSide })
  material.colorNode = texture(map).bias(mipBias)
  return material
}

function drawAdvert({ context, shape, index, design }: { context: CanvasRenderingContext2D; shape: AdvertShape; index: number; design: AdvertDesign }) {
  const [x, y, width, height] = placeAdvert({ shape, index })
  context.save()
  context.beginPath()
  context.rect(x, y, width, height)
  context.clip()
  context.translate(x, y)
  fillShade({ context, width, height, from: design.colours[0], to: design.colours[1] })
  // on a tall poster the picture fills the lower part, on a wide one the right half
  const isTall = shape === 'tall'
  context.save()
  if (isTall) context.translate(0, height * 0.4)
  else context.translate(width * 0.5, 0)
  scenes[design.scene]({ context, width: isTall ? width : width * 0.5, height: isTall ? height * 0.6 : height, colours: design.colours })
  context.restore()
  drawTitle({ context, width: isTall ? width : width * 0.56, height, design, isTall })
  context.restore()
}

function drawTitle({ context, width, height, design: { title, line, colours }, isTall }: { context: CanvasRenderingContext2D; width: number; height: number; design: AdvertDesign; isTall: boolean }) {
  const letter = isTall ? 46 : title.length > 2 ? 44 : 56
  const top = isTall ? 56 : height * 0.42 - ((title.length - 1) * letter) / 2
  context.textAlign = 'left'
  context.textBaseline = 'middle'
  context.fillStyle = colours[2]
  context.font = `800 ${letter}px "Segoe UI", Arial, sans-serif`
  title.forEach((text, i) => context.fillText(findWord(text), 24, top + i * letter * 1.04, width - 48))
  context.fillStyle = colours[3]
  context.fillRect(24, height - (isTall ? 52 : 60), width - 48, 34)
  context.fillStyle = colours[1]
  context.font = '700 20px "Segoe UI", Arial, sans-serif'
  context.fillText(findWord(line), 34, height - (isTall ? 34 : 42), width - 68)
}

function fillShade({ context, width, height, from, to }: { context: CanvasRenderingContext2D; width: number; height: number; from: string; to: string }) {
  const shade = context.createLinearGradient(0, 0, width * 0.4, height)
  shade.addColorStop(0, from)
  shade.addColorStop(0.55, from)
  shade.addColorStop(1, to)
  context.fillStyle = shade
  context.fillRect(0, 0, width, height)
}

function fillDisc({ context, x, y, radius, colour }: { context: CanvasRenderingContext2D; x: number; y: number; radius: number; colour: string }) {
  context.fillStyle = colour
  context.beginPath()
  context.arc(x, y, radius, 0, Math.PI * 2)
  context.fill()
}

function drawLawn({ context, width, height, colours }: Frame) {
  fillDisc({ context, x: width * 0.72, y: height * 0.26, radius: height * 0.12, colour: colours[3] })
  fillDisc({ context, x: width * 0.3, y: height * 1.5, radius: height * 0.9, colour: colours[1] })
  context.strokeStyle = colours[0]
  context.lineWidth = 3
  for (let i = 0; i < 46; i++) {
    const x = (i * 37) % width
    const y = height * (0.72 + ((i * 13) % 26) / 100)
    context.beginPath()
    context.moveTo(x, y)
    context.quadraticCurveTo(x + 2, y - 18, x + ((i % 5) - 2) * 6, y - 30 - (i % 4) * 6)
    context.stroke()
  }
}

/** Plain silhouette of a head and shoulders */
function drawPortrait({ context, width, height, colours }: Frame) {
  fillDisc({ context, x: width * 0.55, y: height * 0.5, radius: height * 0.42, colour: colours[1] })
  context.fillStyle = colours[3]
  context.beginPath()
  context.ellipse(width * 0.55, height * 1.02, width * 0.3, height * 0.34, 0, 0, Math.PI * 2)
  context.fill()
  context.fillRect(width * 0.51, height * 0.52, width * 0.08, height * 0.2)
  context.beginPath()
  context.ellipse(width * 0.55, height * 0.42, height * 0.12, height * 0.16, 0, 0, Math.PI * 2)
  context.fill()
}

function drawStripes({ context, width, height, colours }: Frame) {
  context.lineWidth = height * 0.12
  for (let i = -2; i < 5; i++) {
    context.strokeStyle = i % 2 ? colours[1] : colours[3]
    context.beginPath()
    context.moveTo(width * 0.25 * i, height)
    context.lineTo(width * 0.25 * i + height * 0.7, 0)
    context.stroke()
  }
}

function drawSkyline({ context, width, height, colours }: Frame) {
  for (let i = 0; i < 6; i++) {
    const left = width * (0.04 + i * 0.16)
    const top = height * (0.24 + ((i * 7) % 5) * 0.09)
    context.fillStyle = i % 2 ? colours[3] : colours[1]
    context.fillRect(left, top, width * 0.15, height)
    context.fillStyle = i % 2 ? colours[1] : colours[0]
    for (let k = 0; k < 24; k++) context.fillRect(left + 5 + (k % 3) * width * 0.045, top + 10 + Math.floor(k / 3) * 20, width * 0.025, 10)
  }
}

function drawProduct({ context, width, height, colours }: Frame) {
  fillDisc({ context, x: width * 0.55, y: height * 0.5, radius: height * 0.36, colour: colours[1] })
  context.fillStyle = colours[3]
  context.beginPath()
  context.ellipse(width * 0.55, height * 0.55, width * 0.27, height * 0.17, -0.2, 0, Math.PI * 2)
  context.fill()
  context.strokeStyle = colours[0]
  context.lineWidth = 6
  for (const u of [0.42, 0.53, 0.64]) {
    context.beginPath()
    context.moveTo(width * u, height * 0.5)
    context.lineTo(width * (u + 0.05), height * 0.6)
    context.stroke()
  }
}

function drawPlain({ context, width, height, colours }: Frame) {
  context.strokeStyle = colours[3]
  context.lineWidth = 8
  context.strokeRect(width * 0.2, height * 0.2, width * 0.6, height * 0.5)
}

function drawStage({ context, width, height, colours }: Frame) {
  context.globalAlpha = 0.4
  for (let i = 0; i < 5; i++) {
    context.fillStyle = i % 2 ? colours[3] : colours[1]
    context.beginPath()
    context.moveTo(width * (0.1 + i * 0.2), 0)
    context.lineTo(width * (i * 0.2 - 0.1), height)
    context.lineTo(width * (i * 0.2 + 0.25), height)
    context.fill()
  }
  context.globalAlpha = 1
  for (let i = 0; i < 16; i++) fillDisc({ context, x: (i * width) / 15, y: height * (0.93 - (i % 3) * 0.03), radius: height * 0.08, colour: colours[0] })
}

function drawSun({ context, width, height, colours }: Frame) {
  fillDisc({ context, x: width * 0.6, y: height * 0.45, radius: height * 0.24, colour: colours[1] })
  context.fillStyle = colours[3]
  context.beginPath()
  context.moveTo(0, height * 0.8)
  for (const [u, y] of [[0.25, 0.55], [0.45, 0.75], [0.7, 0.48], [1, 0.8], [1, 1], [0, 1]]) context.lineTo(width * u, height * y)
  context.fill()
}

function drawRoom({ context, width, height, colours }: Frame) {
  context.fillStyle = colours[1]
  context.fillRect(0, height * 0.74, width, height)
  context.fillStyle = colours[3]
  context.fillRect(width * 0.15, height * 0.5, width * 0.6, height * 0.24)
  context.fillRect(width * 0.1, height * 0.44, width * 0.1, height * 0.32)
  context.fillRect(width * 0.7, height * 0.44, width * 0.1, height * 0.32)
  context.fillStyle = colours[2]
  context.fillRect(width * 0.88, height * 0.3, 5, height * 0.46)
  context.beginPath()
  context.moveTo(width * 0.8, height * 0.34)
  for (const [u, y] of [[0.97, 0.34], [0.93, 0.18], [0.84, 0.18]]) context.lineTo(width * u, height * y)
  context.fill()
}
