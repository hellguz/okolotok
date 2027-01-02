/** Canvas with its origin on the floor at the left, y up and metres as its unit */
export type Pen = CanvasRenderingContext2D

type Point = [number, number]

/** Same number from 0 to 1 for the same seed */
export function findShare(seed: number) {
  const value = Math.sin(seed * 127.1 + 11.7) * 43758.5453
  return value - Math.floor(value)
}

/** Solid of one colour that is lit from the front and darker towards its sides; soft joins its points with curves */
export function drawForm({ pen, points, colour, soft = false, depth = 1 }: { pen: Pen; points: Point[]; colour: string; soft?: boolean; depth?: number }) {
  trace({ pen, points, soft })
  pen.fillStyle = colour
  pen.fill()
  const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)]
  const across = pen.createLinearGradient(Math.min(...xs), 0, Math.max(...xs), 0)
  across.addColorStop(0, `rgba(10,8,6,${0.42 * depth})`)
  across.addColorStop(0.32, `rgba(255,250,240,${0.12 * depth})`)
  across.addColorStop(0.6, 'rgba(10,8,6,0.04)')
  across.addColorStop(1, `rgba(10,8,6,${0.5 * depth})`)
  pen.fillStyle = across
  pen.fill()
  const upwards = pen.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys))
  upwards.addColorStop(0, `rgba(10,8,6,${0.3 * depth})`)
  upwards.addColorStop(1, 'rgba(255,250,240,0.08)')
  pen.fillStyle = upwards
  pen.fill()
}

/** Box from its lower left corner */
export function drawBox({ pen, x, y, width, height, colour, depth = 0.5 }: { pen: Pen; x: number; y: number; width: number; height: number; colour: string; depth?: number }) {
  drawForm({ pen, points: [[x, y], [x + width, y], [x + width, y + height], [x, y + height]], colour, depth })
}

/** Ball or egg with light from above */
export function drawBall({ pen, x, y, width, height, colour }: { pen: Pen; x: number; y: number; width: number; height: number; colour: string }) {
  pen.beginPath()
  pen.ellipse(x, y, width / 2, height / 2, 0, 0, Math.PI * 2)
  pen.fillStyle = colour
  pen.fill()
  const light = pen.createRadialGradient(x - width * 0.15, y + height * 0.2, 0, x, y, Math.max(width, height) * 0.62)
  light.addColorStop(0, 'rgba(255,250,240,0.3)')
  light.addColorStop(0.5, 'rgba(255,250,240,0)')
  light.addColorStop(1, 'rgba(10,8,6,0.55)')
  pen.fillStyle = light
  pen.fill()
}

/** Line through points */
export function drawLine({ pen, points, colour, width, soft = false }: { pen: Pen; points: Point[]; colour: string; width: number; soft?: boolean }) {
  pen.beginPath()
  const [first, ...others] = points
  pen.moveTo(...first)
  others.forEach(([x, y], i) => {
    const next = others[i + 1]
    if (soft && next) pen.quadraticCurveTo(x, y, (x + next[0]) / 2, (y + next[1]) / 2)
    else pen.lineTo(x, y)
  })
  pen.strokeStyle = colour
  pen.lineWidth = width
  pen.lineCap = 'round'
  pen.lineJoin = 'round'
  pen.stroke()
}

/** Soft dark spot under something that stands at y */
export function drawShadow({ pen, x, y, width }: { pen: Pen; x: number; y: number; width: number }) {
  pen.save()
  pen.translate(x, y)
  pen.scale(1, 0.12)
  const spot = pen.createRadialGradient(0, 0, 0, 0, 0, width * 0.62)
  spot.addColorStop(0, 'rgba(12,10,8,0.7)')
  spot.addColorStop(1, 'rgba(12,10,8,0)')
  pen.fillStyle = spot
  pen.fillRect(-width, -width, width * 2, width * 2)
  pen.restore()
}

/** Small price card on a foot, with grey lines for its print */
export function drawPrice({ pen, x, y }: { pen: Pen; x: number; y: number }) {
  drawBox({ pen, x, y, width: 0.085, height: 0.055, colour: '#f3f1ea', depth: 0.2 })
  drawLine({ pen, points: [[x + 0.015, y + 0.036], [x + 0.07, y + 0.036]], colour: '#77736c', width: 0.006 })
  drawLine({ pen, points: [[x + 0.03, y + 0.018], [x + 0.07, y + 0.018]], colour: '#9c2a22', width: 0.01 })
}

function trace({ pen, points, soft }: { pen: Pen; points: Point[]; soft: boolean }) {
  pen.beginPath()
  if (!soft) {
    points.forEach((point) => pen.lineTo(...point))
    pen.closePath()
    return
  }
  points.forEach(([x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length]
    const middle: Point = [(x + nextX) / 2, (y + nextY) / 2]
    if (i === 0) pen.moveTo(...middle)
    else pen.quadraticCurveTo(x, y, ...middle)
  })
  const [[x, y], [nextX, nextY]] = points
  pen.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2)
  pen.closePath()
}
