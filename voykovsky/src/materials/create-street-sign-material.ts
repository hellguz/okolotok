import { CanvasTexture, DoubleSide, MeshStandardNodeMaterial, SRGBColorSpace } from 'three/webgpu'
import { texture } from 'three/tsl'
import { findWord } from '../place/find-word'
import { laterPictures } from '../textures/later-pictures'
import { streetSignPlaces, type StreetSign } from './street-sign-places'
import { mipBias } from './mip-bias'

const size = 1024
const numbers: [StreetSign, string][] = [['bigTwo', '2'], ['bigThree', '3'], ['bigFive', '5'], ['bigSix', '6'], ['bigSeven', '7']]

/** Lettering, road boards and posters along the streets in one texture */
export function createStreetSignMaterial() {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No 2D canvas for the street signs')
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  for (const [name, text] of numbers) drawNumber({ context, name, text })
  drawNoEntry(context)
  drawWayIn(context)
  drawText({ context, name: 'shopOne', text: 'ЦВЕТЫ', back: '#2f6b46', front: '#f4f1e6', height: 64 })
  drawText({ context, name: 'shopTwo', text: 'ПРОДУКТЫ', back: '#e2b53a', front: '#3a2a18', height: 64 })
  drawText({ context, name: 'stallFlowers', text: 'ЦВЕТЫ', back: '#2f7a4a', front: '#f4f1e6', height: 46 })
  drawText({ context, name: 'stallCoffee', text: 'КОФЕ', back: '#2b2320', front: '#f0dfc0', height: 54 })
  drawText({ context, name: 'stallGrill', text: 'ШАУРМА', back: '#a8321f', front: '#f7e9c8', height: 42 })
  drawText({ context, name: 'stallTaxi', text: 'ТАКСИ', back: '#e0b32b', front: '#1c1c1c', height: 52 })
  drawChevron(context)
  drawKeepRight(context)
  drawTimetable(context)
  drawBoard({ context, name: 'direction', back: '#1f5aa8', lines: ['↑  ЦЕНТР', '→  УЛ. ВОЛКОВА'] })
  drawBoard({ context, name: 'distance', back: '#e4a51e', lines: ['↑  ПАРК', '→  МЕТРО'], front: '#1b1b1b' })
  const map = new CanvasTexture(canvas)
  laterPictures.push({ map, kind: 'sheet' })
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const material = new MeshStandardNodeMaterial({ roughness: 0.5, side: DoubleSide })
  material.colorNode = texture(map).bias(mipBias)
  return material
}

/** Yellow number of an entrance over the word for entrance */
function drawNumber({ context, name, text }: { context: CanvasRenderingContext2D; name: StreetSign; text: string }) {
  const [x, y, width] = streetSignPlaces[name]
  drawText({ context, name, text: '', back: '#33292a', front: '#f3c93b', height: 84 })
  context.fillText(text, x + width / 2, y + 54)
  context.font = '600 22px "Segoe UI", Arial, sans-serif'
  context.fillText('Вход', x + width / 2, y + 108)
}

/** Red band across the doors that only lead out */
function drawNoEntry(context: CanvasRenderingContext2D) {
  const [x, y, width, height] = streetSignPlaces.noEntry
  context.fillStyle = '#d8232a'
  context.fillRect(x, y, width, height)
  context.fillStyle = '#ffffff'
  context.textAlign = 'right'
  context.font = '600 44px "Segoe UI", Arial, sans-serif'
  context.fillText('Нет входа', x + 296, y + 52)
  context.font = '400 26px "Segoe UI", Arial, sans-serif'
  context.fillText('No entry', x + 296, y + 94)
  context.textAlign = 'center'
  context.strokeStyle = '#ffffff'
  context.lineWidth = 5
  context.beginPath()
  context.arc(x + 338, y + 68, 27, 0, Math.PI * 2)
  context.moveTo(x + 319, y + 49)
  context.lineTo(x + 357, y + 87)
  context.stroke()
}

/** White band with the green line number and the name of the station */
function drawWayIn(context: CanvasRenderingContext2D) {
  const [x, y, width, height] = streetSignPlaces.wayIn
  context.fillStyle = '#eef0f0'
  context.fillRect(x, y, width, height)
  context.fillStyle = '#23a24a'
  context.beginPath()
  context.arc(x + 48, y + 68, 28, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = '#ffffff'
  context.font = '700 38px "Segoe UI", Arial, sans-serif'
  context.fillText('2', x + 48, y + 70)
  context.fillStyle = '#30363a'
  context.textAlign = 'left'
  context.font = '600 46px "Segoe UI", Arial, sans-serif'
  context.fillText('Войковская', x + 88, y + 52)
  context.font = '400 28px "Segoe UI", Arial, sans-serif'
  context.fillText('Voykovskaya', x + 88, y + 96)
  context.textAlign = 'center'
}

function drawText({ context, name, text, back, front, height: letter }: { context: CanvasRenderingContext2D; name: StreetSign; text: string; back: string; front: string; height: number }) {
  const [x, y, width, height] = streetSignPlaces[name]
  context.fillStyle = back
  context.fillRect(x, y, width, height)
  context.fillStyle = front
  context.font = `700 ${letter}px "Segoe UI", Arial, sans-serif`
  context.fillText(findWord(text), x + width / 2, y + height / 2 + 4, width - 24)
}

/** Red and white arrows on the traffic islands */
function drawChevron(context: CanvasRenderingContext2D) {
  const [x, y, width, height] = streetSignPlaces.chevron
  context.fillStyle = '#c62828'
  context.fillRect(x, y, width, height)
  context.fillStyle = '#ffffff'
  for (const left of [18, 70]) {
    context.beginPath()
    for (const [dx, dy] of [[0, 8], [22, 8], [50, 64], [22, 120], [0, 120], [28, 64]]) context.lineTo(x + left + dx - 6, y + dy)
    context.fill()
  }
}

/** White arrow on a blue disc */
function drawKeepRight(context: CanvasRenderingContext2D) {
  const [x, y, width, height] = streetSignPlaces.keepRight
  context.fillStyle = '#1550a5'
  context.fillRect(x, y, width, height)
  context.fillStyle = '#ffffff'
  context.beginPath()
  for (const [dx, dy] of [[30, 38], [44, 24], [84, 64], [84, 34], [102, 34], [102, 100], [36, 100], [36, 82], [68, 82]]) context.lineTo(x + dx, y + dy)
  context.fill()
}

function drawTimetable(context: CanvasRenderingContext2D) {
  const [x, y, width, height] = streetSignPlaces.timetable
  context.fillStyle = '#f0f0ec'
  context.fillRect(x, y, width, height)
  context.fillStyle = '#2a5fa0'
  context.fillRect(x + 8, y + 8, width - 16, 20)
  context.fillStyle = '#8a8d8e'
  for (let row = 0; row < 7; row++) context.fillRect(x + 12, y + 38 + row * 12, 60 + ((row * 37) % 44), 4)
}

function drawBoard({ context, name, back, lines, front = '#ffffff' }: { context: CanvasRenderingContext2D; name: StreetSign; back: string; lines: string[]; front?: string }) {
  const [x, y, width, height] = streetSignPlaces[name]
  context.fillStyle = back
  context.fillRect(x, y, width, height)
  context.strokeStyle = front
  context.lineWidth = 6
  context.strokeRect(x + 10, y + 10, width - 20, height - 20)
  context.fillStyle = front
  context.font = '600 58px "Segoe UI", Arial, sans-serif'
  lines.forEach((line, i) => context.fillText(findWord(line), x + width / 2, y + (height * (i + 0.5)) / lines.length + 4, width - 60))
}
