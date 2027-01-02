import { CanvasTexture, DoubleSide, MeshStandardNodeMaterial, SRGBColorSpace } from 'three/webgpu'
import { texture } from 'three/tsl'
import { findWord } from '../place/find-word'
import { laterPictures } from '../textures/later-pictures'
import { billGrid } from './bill-places'
import { mipBias } from './mip-bias'

type Pen = CanvasRenderingContext2D

interface Line { text: string; y: number; size: number; colour: string; font?: string; align?: 'left' | 'center' | 'right'; x?: number }

const { width, height, columns, rows } = billGrid
const serif = 'Georgia, "Times New Roman", serif'
const sans = '"Segoe UI", Arial, sans-serif'
const chalk = '#e9e6da'
const drawings = [drawConcert, drawTheatre, drawMarket, drawExhibition, drawReading, drawLantern, drawDayMenu, drawCakeMenu]

/** Posters of an advertising column and two menu boards, all invented and without real brands or people */
export function createBillMaterial() {
  const canvas = document.createElement('canvas')
  canvas.width = width * columns
  canvas.height = height * rows
  const pen = canvas.getContext('2d')
  if (!pen) throw new Error('No 2D canvas for the posters')
  drawings.forEach((drawing, i) => {
    pen.save()
    pen.beginPath()
    pen.rect((i % columns) * width, Math.floor(i / columns) * height, width, height)
    pen.clip()
    pen.translate((i % columns) * width, Math.floor(i / columns) * height)
    drawing(pen)
    if (i < drawings.length - 2) age({ pen, seed: i })
    pen.restore()
  })
  const map = new CanvasTexture(canvas)
  laterPictures.push({ map, kind: 'sheet' })
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const material = new MeshStandardNodeMaterial({ roughness: 0.8, side: DoubleSide })
  material.colorNode = texture(map).bias(mipBias)
  return material
}

function fill({ pen, colour }: { pen: Pen; colour: string }) {
  pen.fillStyle = colour
  pen.fillRect(0, 0, width, height)
}

function write({ pen, lines }: { pen: Pen; lines: Line[] }) {
  for (const { text, y, size, colour, font = sans, align = 'center', x = width / 2 } of lines) {
    pen.font = `700 ${size}px ${font}`
    pen.textAlign = align
    pen.textBaseline = 'middle'
    pen.fillStyle = colour
    pen.fillText(findWord(text), x, y, width - 60)
  }
}

function disc({ pen, x, y, radius, colour }: { pen: Pen; x: number; y: number; radius: number; colour: string }) {
  pen.fillStyle = colour
  pen.beginPath()
  pen.arc(x, y, radius, 0, Math.PI * 2)
  pen.fill()
}

/** Creases, paste and faded spots */
function age({ pen, seed }: { pen: Pen; seed: number }) {
  for (let i = 0; i < 40; i++) {
    const [a, b, c] = [1.3, 2.7, 4.1].map((step) => Math.abs(Math.sin((i + 1) * step * 12.9 + seed * 7.7)))
    pen.fillStyle = i % 2 ? `rgba(255,250,235,${0.03 + c * 0.05})` : `rgba(60,50,35,${0.02 + c * 0.05})`
    if (i % 5 === 0) pen.fillRect(0, b * height, width, 2)
    else pen.fillRect(a * width, b * height, 20 + c * 130, 6 + a * 60)
  }
}

function drawConcert(pen: Pen) {
  fill({ pen, colour: '#efe6d2' })
  pen.fillStyle = '#7a1f22'
  pen.fillRect(0, 0, width, 150)
  pen.strokeStyle = '#2b211c'
  pen.lineWidth = 3
  for (let staff = 0; staff < 3; staff++) for (let i = 0; i < 5; i++) {
    pen.beginPath()
    pen.moveTo(30, 230 + staff * 90 + i * 12)
    pen.bezierCurveTo(180, 200 + staff * 90 + i * 12, 330, 265 + staff * 90 + i * 12, 482, 225 + staff * 90 + i * 12)
    pen.stroke()
  }
  for (let i = 0; i < 12; i++) {
    const [x, y] = [60 + i * 35, 236 + ((i * 53) % 220)]
    disc({ pen, x, y, radius: 9, colour: '#2b211c' })
    pen.fillRect(x + 6, y - 42, 3, 42)
  }
  write({ pen, lines: [{ text: 'SOMMERKONZERT', y: 75, size: 56, colour: '#f3e8cf', font: serif }, { text: 'Kammerorchester', y: 535, size: 46, colour: '#7a1f22', font: serif }, { text: 'Werke für Streicher', y: 585, size: 30, colour: '#2b211c', font: serif }, { text: 'Sonnabend · 19.30 Uhr', y: 655, size: 34, colour: '#2b211c' }] })
}

function drawTheatre(pen: Pen) {
  fill({ pen, colour: '#17181c' })
  pen.fillStyle = '#b3202a'
  for (const side of [0, 1]) for (let i = 0; i < 5; i++) {
    pen.beginPath()
    pen.ellipse(side ? width - i * 26 : i * 26, 230, 34, 330 - i * 42, 0, 0, Math.PI * 2)
    pen.globalAlpha = 0.35 + i * 0.12
    pen.fill()
  }
  pen.globalAlpha = 1
  pen.fillStyle = '#f4e7bd'
  pen.beginPath()
  pen.moveTo(230, 0)
  pen.lineTo(282, 0)
  pen.lineTo(370, 430)
  pen.lineTo(142, 430)
  pen.fill()
  pen.fillStyle = '#17181c'
  pen.beginPath()
  pen.ellipse(256, 300, 26, 34, 0, 0, Math.PI * 2)
  pen.fill()
  pen.fillRect(222, 335, 68, 96)
  write({ pen, lines: [{ text: 'SPIELZEIT', y: 500, size: 74, colour: '#ffffff' }, { text: 'Premiere im Großen Haus', y: 565, size: 34, colour: '#e8b13a' }, { text: 'Schauspiel · Oper · Konzert', y: 655, size: 30, colour: '#d6d6d2' }] })
}

function drawMarket(pen: Pen) {
  fill({ pen, colour: '#e9b83a' })
  for (let i = 0; i < 8; i++) {
    pen.fillStyle = i % 2 ? '#ffffff' : '#2f7a4a'
    pen.fillRect(i * 64, 0, 64, 90)
    disc({ pen, x: i * 64 + 32, y: 90, radius: 32, colour: i % 2 ? '#ffffff' : '#2f7a4a' })
  }
  for (const [x, y, radius, colour] of [[150, 420, 70, '#c9412d'], [270, 440, 58, '#6e8f2e'], [370, 415, 72, '#d9722a'], [215, 360, 46, '#7b2f55']] as const) {
    disc({ pen, x, y, radius, colour })
    pen.fillStyle = '#3b4a22'
    pen.fillRect(x - 3, y - radius - 16, 6, 24)
  }
  write({ pen, lines: [{ text: 'WOCHENMARKT', y: 190, size: 62, colour: '#263b2b' }, { text: 'frisch aus der Region', y: 250, size: 36, colour: '#263b2b', font: serif }, { text: 'Mo – Sa', y: 570, size: 62, colour: '#263b2b' }, { text: '6 bis 16 Uhr', y: 640, size: 44, colour: '#263b2b' }] })
}

function drawExhibition(pen: Pen) {
  fill({ pen, colour: '#f1efe9' })
  pen.fillStyle = '#1f3f8f'
  pen.fillRect(60, 90, 210, 210)
  disc({ pen, x: 330, y: 300, radius: 120, colour: '#d23a2a' })
  pen.fillStyle = '#edc02f'
  pen.beginPath()
  pen.moveTo(110, 480)
  pen.lineTo(270, 480)
  pen.lineTo(190, 330)
  pen.fill()
  pen.fillStyle = '#161616'
  pen.fillRect(60, 510, 392, 10)
  write({ pen, lines: [{ text: 'form und farbe', y: 565, size: 54, colour: '#161616', align: 'left', x: 60 }, { text: 'ausstellung', y: 618, size: 38, colour: '#161616', align: 'left', x: 60 }, { text: 'di – so · 10 – 18 uhr', y: 670, size: 28, colour: '#d23a2a', align: 'left', x: 60 }] })
}

function drawReading(pen: Pen) {
  fill({ pen, colour: '#2f5d62' })
  pen.fillStyle = '#e8dcc0'
  for (const side of [-1, 1]) {
    pen.beginPath()
    pen.moveTo(256, 250)
    pen.quadraticCurveTo(256 + side * 90, 200, 256 + side * 190, 235)
    pen.lineTo(256 + side * 190, 430)
    pen.quadraticCurveTo(256 + side * 90, 395, 256, 445)
    pen.fill()
  }
  pen.fillStyle = '#7c7159'
  for (const side of [-1, 1]) for (let i = 0; i < 7; i++) pen.fillRect(side < 0 ? 90 : 285, 265 + i * 20, 135 - (i % 3) * 18, 4)
  write({ pen, lines: [{ text: 'Lesung', y: 100, size: 96, colour: '#f0e4c6', font: serif }, { text: 'Gedichte und Balladen', y: 515, size: 40, colour: '#f0e4c6', font: serif }, { text: 'Eintritt frei', y: 590, size: 34, colour: '#e3a34a' }, { text: 'Stadtbücherei', y: 655, size: 34, colour: '#f0e4c6' }] })
}

function drawLantern(pen: Pen) {
  fill({ pen, colour: '#1d2747' })
  for (let i = 0; i < 30; i++) disc({ pen, x: (i * 97) % width, y: 20 + ((i * 61) % 260), radius: 2 + (i % 3), colour: '#f4e6a8' })
  pen.fillStyle = '#0f1428'
  for (const [x, top, wide] of [[0, 400, 110], [100, 350, 90], [190, 420, 120], [300, 330, 80], [380, 390, 140]] as const) {
    pen.fillRect(x, top, wide, 200)
    pen.beginPath()
    pen.moveTo(x - 6, top)
    pen.lineTo(x + wide / 2, top - 70)
    pen.lineTo(x + wide + 6, top)
    pen.fill()
  }
  pen.fillStyle = '#f2c35a'
  for (let i = 0; i < 18; i++) pen.fillRect(18 + ((i * 83) % 470), 430 + ((i * 37) % 90), 14, 20)
  write({ pen, lines: [{ text: 'STADTFÜHRUNG', y: 580, size: 56, colour: '#ffffff' }, { text: 'bei Laternenschein', y: 632, size: 38, colour: '#f2c35a', font: serif }, { text: 'Treffpunkt am Denkmal', y: 685, size: 26, colour: '#ffffff' }] })
}

function drawDayMenu(pen: Pen) {
  drawBoard({ pen, title: 'Tageskarte', lines: ['Kartoffelsuppe', 'Rostbratwurst', 'Klöße mit Rotkraut', 'Rinderroulade', 'Käsespätzle', 'Apfelstrudel'], prices: ['5,90', '4,50', '9,80', '16,50', '11,90', '5,20'] })
}

function drawCakeMenu(pen: Pen) {
  drawBoard({ pen, title: 'Kaffee & Kuchen', lines: ['Filterkaffee', 'Milchkaffee', 'Heiße Schokolade', 'Zwiebelkuchen', 'Pflaumenkuchen', 'Käsekuchen'], prices: ['2,90', '3,80', '3,90', '4,80', '3,60', '3,90'] })
}

/** Blackboard written with chalk */
function drawBoard({ pen, title, lines, prices }: { pen: Pen; title: string; lines: string[]; prices: string[] }) {
  fill({ pen, colour: '#22262a' })
  for (let i = 0; i < 12; i++) {
    pen.fillStyle = 'rgba(220,220,210,.03)'
    pen.fillRect((i * 131) % 400, (i * 211) % 660, 190, 46)
  }
  write({ pen, lines: [
    { text: title, y: 80, size: 60, colour: '#f0d27a', font: '"Segoe Print", "Comic Sans MS", cursive' },
    ...lines.map((text, i): Line => ({ text, y: 200 + i * 78, size: 34, colour: chalk, font: '"Segoe Print", "Comic Sans MS", cursive', align: 'left', x: 34 })),
    ...prices.map((text, i): Line => ({ text, y: 200 + i * 78, size: 34, colour: chalk, font: '"Segoe Print", "Comic Sans MS", cursive', align: 'right', x: 478 })),
  ] })
  pen.strokeStyle = chalk
  pen.lineWidth = 3
  pen.beginPath()
  pen.moveTo(60, 128)
  pen.quadraticCurveTo(256, 144, 452, 126)
  pen.stroke()
}
