import type { WindowDisplay } from '../../world/window-display'
import { drawBall, drawBox, drawForm, drawLine, drawPrice, drawShadow, findShare, type Pen } from './display-pen'
import { drawMannequin } from './draw-mannequin'

const [linen, wood, white] = ['#cfc6b4', '#8a6a48', '#e4e1da']
const bindings = ['#7d2b25', '#24425c', '#d8cdb0', '#2f5140', '#c08a34', '#383436', '#b8bcb9', '#6b4a6e', '#a8502f', '#e2ddd0']
const leathers = ['#6d4428', '#2b2422', '#9a6a3a', '#7a2722', '#4a5440', '#b79a76']
const glazes = ['#5c7f92', '#d9d0bd', '#8a9c7c', '#b5704a', '#2f4c66', '#e6e2d8']

/** What stands in the shop windows of each trade */
export const displayDrawings: Record<WindowDisplay, (pen: Pen) => void> = {
  women: drawWomen, men: drawMen, flowers: drawFlowers, cosmetics: drawCosmetics,
  shoes: drawShoes, books: drawBooks, bakery: drawBakery, glasses: drawGlasses,
  jewellery: drawJewellery, bags: drawBags, ceramics: drawCeramics, cafe: drawCafe,
}

function drawWomen(pen: Pen) {
  drawMannequin({ pen, x: 0.42, outfit: { top: '#8c3b2c', hem: 0.52, flare: 0.04, trousers: '#26262b', scarf: '#c9a46a', hasHead: true } })
  drawMannequin({ pen, x: 1.12, scale: 0.97, outfit: { top: '#23324a', hem: 0.5, flare: 0.13 } })
  drawPlinth({ pen, x: 1.42, width: 0.36, height: 0.42 })
  drawHandbag({ pen, x: 1.6, y: 0.42, size: 0.27, colour: '#7a4a2a' })
  drawMannequin({ pen, x: 2.02, outfit: { top: '#c9b89a', hem: 0.84, flare: 0.02, trousers: '#3c4a5e', shirt: '#efece4', bag: '#4a2c20', hasHead: true } })
}

function drawMen(pen: Pen) {
  drawMannequin({ pen, x: 0.45, scale: 1.05, body: '#8e8b86', outfit: { top: '#2c3a34', hem: 0.8, trousers: '#5a4a38', shirt: '#c9c2b0', scarf: '#7b3127' } })
  drawPlinth({ pen, x: 0.86, width: 0.5, height: 0.55 })
  ;['#31455e', '#6e6f70', '#8f4a34', '#d6cfbf'].forEach((colour, i) => drawBox({ pen, x: 0.92 + findShare(i) * 0.02, y: 0.55 + i * 0.045, width: 0.36, height: 0.042, colour }))
  drawMannequin({ pen, x: 1.82, scale: 1.06, body: '#8e8b86', outfit: { top: '#3a4660', hem: 0.86, trousers: '#2b3550', shirt: '#e9e6de' } })
}

function drawFlowers(pen: Pen) {
  const blooms = ['#c23a4a', '#e2b13a', '#e8e3da', '#d2713a', '#8d5aa0', '#d98aa0']
  drawBox({ pen, x: 0.1, y: 0.42, width: 2.2, height: 0.035, colour: wood })
  drawBox({ pen, x: 0.3, y: 0.92, width: 1.8, height: 0.035, colour: wood })
  for (const x of [0.14, 1.2, 2.22]) drawBox({ pen, x, y: 0, width: 0.045, height: 0.42, colour: wood })
  for (const x of [0.36, 2.0]) drawBox({ pen, x, y: 0.45, width: 0.045, height: 0.47, colour: wood })
  const rows = [{ y: 0.955, from: 0.45, count: 5, step: 0.37, rise: 0.85 }, { y: 0.455, from: 0.3, count: 6, step: 0.36, rise: 0.5 }, { y: 0, from: 0.25, count: 5, step: 0.45, rise: 0.4 }]
  rows.forEach(({ y, from, count, step, rise }, row) => {
    for (let i = 0; i < count; i++) {
      const seed = row * 17 + i * 5
      const x = from + i * step
      const pot = 0.13 + findShare(seed) * 0.05
      drawShadow({ pen, x, y, width: pot * 2 })
      drawForm({ pen, colour: ['#8f9a94', '#a9633f', '#4a4a48', '#d8d2c4'][seed % 4], points: [[x - pot / 2, y], [x + pot / 2, y], [x + pot * 0.66, y + pot * 1.3], [x - pot * 0.66, y + pot * 1.3]] })
      drawBunch({ pen, x, y: y + pot * 1.25, width: pot * 2, height: rise * (0.45 + findShare(seed + 2) * 0.3), bloom: blooms[(seed + row) % blooms.length], seed })
    }
  })
}

function drawBunch({ pen, x, y, width, height, bloom, seed }: { pen: Pen; x: number; y: number; width: number; height: number; bloom: string; seed: number }) {
  for (let i = 0; i < 34; i++) {
    const side = findShare(seed + i * 1.7) * 2 - 1
    const up = 0.3 + findShare(seed + i * 2.9) * 0.6
    const [toX, toY] = [x + side * width * 0.75 * up, y + height * up]
    drawLine({ pen, points: [[x + side * 0.03, y], [toX, toY]], colour: ['#33502e', '#4c6b38', '#26401f'][i % 3], width: 0.016 })
    drawBall({ pen, x: toX, y: toY, width: 0.075, height: 0.032 + findShare(i) * 0.04, colour: ['#3d5c33', '#587840', '#2c4726'][i % 3] })
  }
  for (let i = 0; i < 15; i++) {
    const side = findShare(seed + i * 3.3) * 2 - 1
    const size = 0.045 + findShare(seed + i) * 0.035
    const [atX, atY] = [x + side * width * 0.62, y + height * (0.62 + findShare(seed + i * 4.1) * 0.38 - side * side * 0.2)]
    drawBall({ pen, x: atX, y: atY, width: size, height: size * 0.85, colour: bloom })
    drawBall({ pen, x: atX, y: atY, width: size * 0.35, height: size * 0.3, colour: '#6a4a24' })
  }
}

function drawCosmetics(pen: Pen) {
  const tints = ['#d9c3a0', '#c98a94', '#e9e5dc', '#5e7c84', '#a33a44', '#2e2b2e', '#c6a24c']
  // from the top step down, so that what stands on a step covers the one behind it
  ;[3, 2, 1, 0].forEach((row) => {
    const y = row * 0.36
    const [from, to] = [0.12 + row * 0.18, 2.28 - row * 0.18]
    drawBox({ pen, x: from, y, width: to - from, height: 0.34, colour: '#ece9e2', depth: 0.3 })
    drawLine({ pen, points: [[from, y + 0.34], [to, y + 0.34]], colour: '#fbfaf6', width: 0.02 })
    const count = Math.floor((to - from) / 0.115)
    for (let i = 0; i < count; i++) {
      const seed = row * 23 + Math.floor(i / 3)
      const [wide, tall] = [0.045 + findShare(seed) * 0.04, 0.07 + findShare(seed + 5) * 0.13]
      const x = from + 0.06 + i * 0.115
      drawBox({ pen, x: x - wide / 2, y: y + 0.36, width: wide, height: tall, colour: tints[seed % tints.length], depth: 0.9 })
      drawBox({ pen, x: x - wide * 0.22, y: y + 0.36 + tall, width: wide * 0.44, height: 0.028, colour: seed % 2 ? '#bfa46a' : '#2a282a' })
      drawLine({ pen, points: [[x - wide * 0.25, y + 0.36 + tall * 0.5], [x + wide * 0.25, y + 0.36 + tall * 0.5]], colour: 'rgba(250,248,240,0.8)', width: tall * 0.2 })
    }
  })
  // blank coloured show card at the back
  drawBox({ pen, x: 0.92, y: 1.62, width: 0.56, height: 0.62, colour: '#c78d92', depth: 0.25 })
  drawBall({ pen, x: 1.2, y: 1.92, width: 0.2, height: 0.3, colour: '#e8d9c6' })
}

function drawPlinth({ pen, x, width, height, colour = white }: { pen: Pen; x: number; width: number; height: number; colour?: string }) {
  drawShadow({ pen, x: x + width / 2, y: 0.01, width: width * 1.4 })
  drawBox({ pen, x, y: 0, width, height, colour, depth: 0.4 })
  drawLine({ pen, points: [[x + 0.005, height - 0.006], [x + width - 0.005, height - 0.006]], colour: '#faf8f2', width: 0.014 })
}

function drawShoe({ pen, x, y, colour, turn }: { pen: Pen; x: number; y: number; colour: string; turn: number }) {
  pen.save()
  pen.translate(x, y)
  pen.scale(turn, 1)
  const isBoot = findShare(x * 7 + y) > 0.6
  const shaft = isBoot ? 0.21 : 0.1
  drawForm({ pen, soft: true, colour, points: [[-0.13, 0.015], [0.13, 0.015], [0.145, 0.05], [0.06, 0.08], [0.0, 0.1], [-0.02, shaft], [-0.12, shaft + 0.01], [-0.135, 0.07]] })
  drawBox({ pen, x: -0.125, y: 0, width: 0.255, height: 0.018, colour: '#241d18' })
  drawLine({ pen, points: [[0.01, 0.092], [0.05, 0.078]], colour: 'rgba(240,235,220,0.7)', width: 0.008 })
  pen.restore()
}

function drawShoes(pen: Pen) {
  const steps = [{ x: 0.08, width: 0.72, height: 0.18 }, { x: 0.82, width: 0.7, height: 0.52 }, { x: 1.55, width: 0.75, height: 0.3 }]
  steps.forEach(({ x, width, height }, i) => {
    drawPlinth({ pen, x, width, height })
    for (const share of [0.27, 0.73]) {
      const colour = leathers[(i * 2 + (share > 0.5 ? 1 : 0)) % leathers.length]
      drawShadow({ pen, x: x + width * share, y: height, width: 0.34 })
      drawShoe({ pen, x: x + width * share + 0.035, y: height + 0.012, colour, turn: 1 })
      drawShoe({ pen, x: x + width * share - 0.02, y: height, colour, turn: 1 })
    }
    drawPrice({ pen, x: x + width * 0.46, y: height })
  })
  drawLine({ pen, points: [[1.17, 0.54], [1.17, 0.88]], colour: '#8d8a84', width: 0.012 })
  drawBox({ pen, x: 0.98, y: 0.88, width: 0.38, height: 0.014, colour: '#c9c5bc' })
  drawShoe({ pen, x: 1.17, y: 0.895, colour: '#8a2a24', turn: -1 })
}

function drawBook({ pen, x, y, width, height, seed }: { pen: Pen; x: number; y: number; width: number; height: number; seed: number }) {
  const [cover, ink] = [bindings[seed % bindings.length], bindings[(seed * 3 + 4) % bindings.length]]
  drawBox({ pen, x, y, width, height, colour: cover, depth: 0.25 })
  drawBox({ pen, x: x + width * 0.12, y: y + height * 0.62, width: width * 0.76, height: height * 0.09, colour: '#efeade', depth: 0 })
  drawBox({ pen, x: x + width * 0.24, y: y + height * 0.84, width: width * 0.52, height: height * 0.035, colour: '#efeade', depth: 0 })
  if (seed % 2) drawBall({ pen, x: x + width / 2, y: y + height * 0.32, width: width * 0.6, height: height * 0.34, colour: ink })
  else drawBox({ pen, x: x + width * 0.12, y: y + height * 0.1, width: width * 0.76, height: height * 0.42, colour: ink, depth: 0.4 })
  drawLine({ pen, points: [[x + width * 0.04, y], [x + width * 0.04, y + height]], colour: 'rgba(10,8,6,0.3)', width: 0.006 })
}

function drawBooks(pen: Pen) {
  const rows = [{ y: 0.06, step: 0.26, count: 9, from: 0.06 }, { y: 0.44, step: 0.25, count: 8, from: 0.2 }, { y: 0.8, step: 0.27, count: 6, from: 0.4 }]
  ;[...rows].reverse().forEach(({ y, step, count, from }, i) => {
    const row = 2 - i
    drawBox({ pen, x: from - 0.05, y: y - 0.05, width: step * count + 0.06, height: 0.05, colour: '#b79c74' })
    drawBox({ pen, x: from - 0.05, y: Math.max(0, y - 0.34), width: step * count + 0.06, height: Math.min(0.29, y - 0.05), colour: '#5d4c39', depth: 0.7 })
    for (let place = 0; place < count; place++) {
      const seed = row * 11 + place * 7
      const width = 0.15 + findShare(seed) * 0.06
      drawBook({ pen, x: from + place * step, y, width, height: width * (1.35 + findShare(seed + 3) * 0.25), seed })
      if (place % 3 === 1) drawPrice({ pen, x: from + place * step + width * 0.7, y })
    }
  })
  for (let i = 0; i < 5; i++) drawBox({ pen, x: 2.08 + findShare(i) * 0.02, y: 0.44 + i * 0.034, width: 0.24, height: 0.032, colour: bindings[i * 2] })
}

function drawBakery(pen: Pen) {
  drawBox({ pen, x: 0.05, y: 0, width: 2.3, height: 0.5, colour: '#a8875c', depth: 0.3 })
  for (let i = 0; i < 10; i++) drawLine({ pen, points: [[0.05 + i * 0.23, 0.02], [0.05 + i * 0.23, 0.48]], colour: 'rgba(40,25,12,0.35)', width: 0.01 })
  drawBox({ pen, x: 0.03, y: 0.5, width: 2.34, height: 0.03, colour: '#e0d6c2' })
  ;[0.3, 0.86, 1.42].forEach((x, tray) => {
    drawForm({ pen, colour: '#9c7440', points: [[x - 0.2, 0.53], [x + 0.2, 0.53], [x + 0.25, 0.64], [x - 0.25, 0.64]] })
    for (let i = 0; i < 9; i++) drawBall({ pen, x: x - 0.19 + (i % 5) * 0.093 + (i > 4 ? 0.045 : 0), y: 0.67 + (i > 4 ? 0.065 : 0), width: tray === 1 ? 0.16 : 0.115, height: 0.085, colour: ['#b06f30', '#8a4f22', '#c98d46'][(i + tray) % 3] })
    drawPrice({ pen, x: x - 0.04, y: 0.55 })
  })
  // cake on a glass foot
  drawShadow({ pen, x: 2.0, y: 0.535, width: 0.4 })
  drawForm({ pen, colour: '#d5dadb', points: [[1.96, 0.53], [2.04, 0.53], [2.02, 0.68], [1.98, 0.68]] })
  drawBox({ pen, x: 1.8, y: 0.68, width: 0.4, height: 0.015, colour: '#e6eaea' })
  drawBox({ pen, x: 1.84, y: 0.695, width: 0.32, height: 0.1, colour: '#5a3322' })
  drawBox({ pen, x: 1.84, y: 0.735, width: 0.32, height: 0.02, colour: '#efe2c8' })
  for (let i = 0; i < 6; i++) drawBall({ pen, x: 1.87 + i * 0.052, y: 0.81, width: 0.035, height: 0.035, colour: '#a3202a' })
  drawBox({ pen, x: 0.2, y: 0.96, width: 1.4, height: 0.022, colour: '#c9ced0' })
  for (const x of [0.24, 1.55]) drawLine({ pen, points: [[x, 0.53], [x, 0.96]], colour: '#aeb3b5', width: 0.014 })
  for (let i = 0; i < 6; i++) drawBall({ pen, x: 0.34 + i * 0.22, y: 1.025, width: 0.2, height: 0.1, colour: ['#8f5526', '#b98244', '#6f3f1e'][i % 3] })
}

function drawSpectacles({ pen, x, y, colour }: { pen: Pen; x: number; y: number; colour: string }) {
  for (const side of [-1, 1]) {
    pen.beginPath()
    pen.ellipse(x + side * 0.038, y, 0.03, 0.023, 0, 0, Math.PI * 2)
    pen.fillStyle = 'rgba(150,170,180,0.5)'
    pen.fill()
    pen.strokeStyle = colour
    pen.lineWidth = 0.009
    pen.stroke()
  }
  drawLine({ pen, points: [[x - 0.01, y + 0.006], [x + 0.01, y + 0.006]], colour, width: 0.008 })
}

function drawGlasses(pen: Pen) {
  const frames = ['#1d1b1c', '#7a4a24', '#9c2a2a', '#26466a', '#a79358', '#5b5f62']
  ;[0.1, 0.62, 1.14, 1.66].forEach((x, stand) => {
    const height = [0.72, 0.98, 0.6, 0.88][stand]
    drawPlinth({ pen, x, width: 0.42, height, colour: stand % 2 ? '#dfe6e8' : '#f0eee8' })
    for (let row = 0; row < Math.floor((height - 0.1) / 0.15); row++) {
      const y = height - 0.09 - row * 0.15
      drawBox({ pen, x: x + 0.03, y: y - 0.045, width: 0.36, height: 0.012, colour: '#b9c2c6' })
      for (const side of [0.12, 0.3]) drawSpectacles({ pen, x: x + side, y, colour: frames[(stand * 3 + row * 2 + (side > 0.2 ? 1 : 0)) % frames.length] })
    }
    drawSpectacles({ pen, x: x + 0.21, y: height + 0.03, colour: frames[stand] })
  })
  drawBox({ pen, x: 2.16, y: 0, width: 0.2, height: 0.62, colour: '#2f7f95', depth: 0.25 })
}

function drawJewellery(pen: Pen) {
  drawBox({ pen, x: 0.04, y: 0, width: 2.32, height: 0.4, colour: '#39363a', depth: 0.4 })
  drawBox({ pen, x: 0.02, y: 0.4, width: 2.36, height: 0.03, colour: linen })
  ;[0.3, 0.95, 1.6, 2.14].forEach((x, i) => {
    const colour = i % 2 ? '#2b2a30' : '#ddd5c6'
    drawShadow({ pen, x, y: 0.43, width: 0.34 })
    drawForm({ pen, soft: true, colour, points: [[x - 0.13, 0.43], [x + 0.13, 0.43], [x + 0.15, 0.66], [x + 0.04, 0.72], [x + 0.045, 0.88], [x - 0.045, 0.88], [x - 0.04, 0.72], [x - 0.15, 0.66]] })
    drawLine({ pen, soft: true, points: [[x - 0.05, 0.75], [x - 0.07, 0.63], [x, 0.55], [x + 0.07, 0.63], [x + 0.05, 0.75]], colour: i % 3 ? '#d3d6da' : '#d2a94a', width: 0.011 })
    drawBall({ pen, x, y: 0.575, width: 0.035, height: 0.045, colour: ['#b8323c', '#3c6fa0', '#e9e6dd', '#3e7a58'][i] })
  })
  for (let i = 0; i < 9; i++) {
    const x = 0.52 + (i % 3) * 0.085 + Math.floor(i / 3) * 0.65
    drawBox({ pen, x: x - 0.016, y: 0.435, width: 0.032, height: 0.15, colour: ['#4a2f20', '#1f1d1e', '#a8acb0'][i % 3] })
    drawBall({ pen, x, y: 0.51, width: 0.062, height: 0.062, colour: '#c9b27a' })
    drawBall({ pen, x, y: 0.51, width: 0.044, height: 0.044, colour: '#f3f1ea' })
  }
}

function drawHandbag({ pen, x, y, size, colour }: { pen: Pen; x: number; y: number; size: number; colour: string }) {
  drawShadow({ pen, x, y, width: size * 1.3 })
  drawLine({ pen, soft: true, points: [[x - size * 0.28, y + size * 0.72], [x - size * 0.22, y + size * 1.2], [x + size * 0.22, y + size * 1.2], [x + size * 0.28, y + size * 0.72]], colour: '#2a1d15', width: 0.016 })
  drawForm({ pen, colour, points: [[x - size * 0.5, y], [x + size * 0.5, y], [x + size * 0.42, y + size * 0.78], [x - size * 0.42, y + size * 0.78]] })
  drawForm({ pen, colour, points: [[x - size * 0.43, y + size * 0.42], [x + size * 0.43, y + size * 0.42], [x + size * 0.42, y + size * 0.78], [x - size * 0.42, y + size * 0.78]], depth: 0.6 })
  drawBall({ pen, x, y: y + size * 0.42, width: size * 0.1, height: size * 0.08, colour: '#c9a552' })
}

function drawBags(pen: Pen) {
  const places = [{ x: 0.32, y: 0.12, size: 0.4 }, { x: 0.88, y: 0.42, size: 0.34 }, { x: 1.46, y: 0.2, size: 0.42 }, { x: 2.05, y: 0.52, size: 0.32 }]
  places.forEach(({ x, y, size }, i) => {
    drawPlinth({ pen, x: x - 0.26, width: 0.52, height: y, colour: i % 2 ? '#b99e78' : white })
    drawHandbag({ pen, x, y, size, colour: leathers[i] })
    drawPrice({ pen, x: x + 0.14, y })
  })
  drawBox({ pen, x: 0.05, y: 1.06, width: 2.3, height: 0.025, colour: wood })
}

function drawPiece({ pen, x, y, seed }: { pen: Pen; x: number; y: number; seed: number }) {
  const colour = glazes[seed % glazes.length]
  const kind = seed % 4
  drawShadow({ pen, x, y, width: 0.26 })
  if (kind === 0) drawForm({ pen, soft: true, colour, points: [[x - 0.05, y], [x + 0.05, y], [x + 0.11, y + 0.14], [x + 0.035, y + 0.26], [x + 0.05, y + 0.31], [x - 0.05, y + 0.31], [x - 0.035, y + 0.26], [x - 0.11, y + 0.14]] })
  if (kind === 1) drawForm({ pen, colour, points: [[x - 0.045, y], [x + 0.045, y], [x + 0.13, y + 0.1], [x - 0.13, y + 0.1]] })
  if (kind === 2) {
    drawBall({ pen, x, y: y + 0.12, width: 0.25, height: 0.25, colour })
    drawBall({ pen, x, y: y + 0.12, width: 0.15, height: 0.15, colour: '#e6e2d8' })
  }
  if (kind !== 3) return
  for (const side of [-0.055, 0.055]) {
    drawBox({ pen, x: x + side - 0.038, y, width: 0.076, height: 0.095, colour, depth: 0.9 })
    drawLine({ pen, points: [[x + side + 0.04, y + 0.075], [x + side + 0.062, y + 0.05], [x + side + 0.04, y + 0.025]], colour, width: 0.011 })
  }
}

function drawCeramics(pen: Pen) {
  for (const y of [0.3, 0.72]) drawBox({ pen, x: 0.06, y: y - 0.03, width: 2.28, height: 0.03, colour: '#b48e60' })
  for (const x of [0.06, 1.18, 2.3]) drawBox({ pen, x, y: 0, width: 0.04, height: 0.72, colour: '#8f6d46' })
  ;[0, 0.3, 0.72].forEach((y, row) => {
    for (let i = 0; i < 7; i++) if (findShare(row * 9 + i) > 0.12) drawPiece({ pen, x: 0.25 + i * 0.32, y, seed: row * 5 + i * 3 })
  })
}

function drawChair({ pen, x, turn }: { pen: Pen; x: number; turn: number }) {
  const colour = '#4a3322'
  drawLine({ pen, points: [[x - turn * 0.2, 0.92], [x - turn * 0.17, 0.46], [x - turn * 0.21, 0.01]], colour, width: 0.034 })
  drawLine({ pen, points: [[x + turn * 0.18, 0.46], [x + turn * 0.2, 0.01]], colour, width: 0.03 })
  drawBox({ pen, x: x - 0.21, y: 0.44, width: 0.42, height: 0.04, colour: '#7a5434' })
  drawShadow({ pen, x, y: 0.01, width: 0.5 })
}

function drawCafe(pen: Pen) {
  drawChair({ pen, x: 0.36, turn: 1 })
  drawChair({ pen, x: 1.64, turn: -1 })
  drawShadow({ pen, x: 1, y: 0.01, width: 0.7 })
  drawBox({ pen, x: 0.97, y: 0.02, width: 0.06, height: 0.7, colour: '#2c2a28' })
  drawBox({ pen, x: 0.78, y: 0, width: 0.44, height: 0.025, colour: '#2c2a28' })
  drawBox({ pen, x: 0.62, y: 0.71, width: 0.76, height: 0.035, colour: '#8a5c36' })
  for (const x of [0.78, 1.24]) {
    drawBox({ pen, x: x - 0.065, y: 0.746, width: 0.13, height: 0.01, colour: '#e9e6de' })
    drawBox({ pen, x: x - 0.036, y: 0.756, width: 0.072, height: 0.055, colour: '#f1eee6', depth: 0.8 })
  }
  drawBox({ pen, x: 0.98, y: 0.746, width: 0.05, height: 0.11, colour: '#9fb3ae' })
  drawBunch({ pen, x: 1.005, y: 0.85, width: 0.1, height: 0.18, bloom: '#c8503c', seed: 3 })
  drawForm({ pen, colour: '#a9633f', points: [[2.05, 0], [2.25, 0], [2.29, 0.26], [2.01, 0.26]] })
  drawBunch({ pen, x: 2.15, y: 0.25, width: 0.3, height: 0.75, bloom: '#5d7c46', seed: 9 })
}
