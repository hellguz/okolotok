import { drawBall, drawBox, drawForm, drawLine, drawShadow, findShare, type Pen } from './display-pen'

export interface Outfit {
  /** Jacket, coat, pullover or the upper part of a dress */
  top: string
  /** Metres above the floor where the top ends: 0.45 is a long coat, 0.88 a pullover */
  hem: number
  /** Metres that the top is wider at its hem than at the hips */
  flare?: number
  trousers?: string
  /** Shirt that shows in an open jacket */
  shirt?: string
  scarf?: string
  bag?: string
  hasHead?: boolean
}

/** Shop window figure without a face, in the clothes of its outfit */
export function drawMannequin({ pen, x, scale = 1, body = '#d9d4cb', outfit }: { pen: Pen; x: number; scale?: number; body?: string; outfit: Outfit }) {
  const { top, hem, flare = 0, trousers, shirt, scarf, bag, hasHead = false } = outfit
  drawShadow({ pen, x, y: 0.02, width: 0.62 * scale })
  pen.save()
  pen.translate(x, 0)
  pen.scale(scale, scale)
  drawBox({ pen, x: -0.17, y: 0.005, width: 0.34, height: 0.018, colour: '#a9a7a2' })
  drawLegs({ pen, colour: trousers ?? body, isBare: !trousers })
  drawForm({ pen, points: [[-0.045, 1.4], [0.045, 1.4], [0.04, 1.54], [-0.04, 1.54]], colour: body })
  if (hasHead) drawBall({ pen, x: 0.005, y: 1.645, width: 0.165, height: 0.235, colour: body })
  drawArm({ pen, side: -1, top, body })
  drawArm({ pen, side: 1, top, body })
  const low = 0.19 + flare
  drawForm({ pen, soft: true, colour: top, points: [[-low, hem], [0, hem - 0.015], [low, hem], [low, hem + 0.02], [0.175, 0.9], [0.135, 1.1], [0.185, 1.3], [0.2, 1.42], [0.1, 1.47], [0, 1.44], [-0.1, 1.47], [-0.2, 1.42], [-0.185, 1.3], [-0.135, 1.1], [-0.175, 0.9], [-low, hem + 0.02]] })
  drawFolds({ pen, hem, low })
  if (shirt) drawForm({ pen, colour: shirt, points: [[-0.065, 1.455], [0.065, 1.455], [0.03, 1.12], [0.012, hem + 0.02], [-0.012, hem + 0.02], [-0.03, 1.12]], depth: 0.5 })
  if (scarf) drawScarf({ pen, colour: scarf })
  if (bag) drawBag({ pen, colour: bag })
  pen.restore()
}

function drawLegs({ pen, colour, isBare }: { pen: Pen; colour: string; isBare: boolean }) {
  const [thigh, ankle] = isBare ? [0.085, 0.035] : [0.1, 0.07]
  for (const side of [-1, 1]) {
    const [hip, foot] = [side * 0.085, side * 0.095]
    drawForm({ pen, colour, points: [[hip - thigh, 0.95], [hip + thigh, 0.95], [foot + ankle + 0.02, 0.48], [foot + ankle, 0.09], [foot - ankle, 0.09], [foot - ankle - 0.02, 0.48]] })
    drawForm({ pen, soft: true, colour: '#2a221e', points: [[foot - 0.05, 0.025], [foot + 0.05 + side * 0.03, 0.025], [foot + 0.05, 0.11], [foot - 0.05, 0.11]] })
  }
}

function drawArm({ pen, side, top, body }: { pen: Pen; side: number; top: string; body: string }) {
  // one arm hangs, the other one is bent to the hip
  const [elbow, wrist] = side < 0 ? [[-0.29, 1.13], [-0.275, 0.88]] : [[0.32, 1.15], [0.2, 0.98]]
  drawLine({ pen, points: [[side * 0.165, 1.385], [elbow[0], elbow[1]], [wrist[0], wrist[1]]], colour: 'rgba(20,16,13,0.3)', width: 0.1 })
  drawLine({ pen, points: [[side * 0.165, 1.385], [elbow[0], elbow[1]], [wrist[0], wrist[1]]], colour: top, width: 0.094 })
  drawLine({ pen, points: [[side * 0.155, 1.4], [elbow[0] - 0.012, elbow[1] + 0.01]], colour: 'rgba(255,250,240,0.12)', width: 0.03 })
  drawBall({ pen, x: wrist[0], y: wrist[1] - 0.065, width: 0.055, height: 0.12, colour: body })
}

function drawFolds({ pen, hem, low }: { pen: Pen; hem: number; low: number }) {
  for (let i = 0; i < 7; i++) {
    const share = (i + 0.3 + findShare(i + hem * 10) * 0.4) / 7 * 2 - 1
    const height = 0.2 + findShare(i * 3.1 + low) * 0.4
    drawLine({ pen, points: [[share * low * 0.92, hem + 0.02], [share * 0.13, Math.min(1.25, hem + height)]], colour: i % 3 ? 'rgba(10,8,6,0.22)' : 'rgba(255,250,240,0.12)', width: 0.012 })
  }
  drawLine({ pen, points: [[0.004, hem + 0.02], [0.004, 1.4]], colour: 'rgba(10,8,6,0.35)', width: 0.007 })
}

function drawScarf({ pen, colour }: { pen: Pen; colour: string }) {
  drawForm({ pen, colour, points: [[0.02, 1.44], [0.09, 1.44], [0.1, 1.02], [0.035, 1.0]] })
  drawBall({ pen, x: 0, y: 1.455, width: 0.22, height: 0.12, colour })
  for (let i = 0; i < 4; i++) drawLine({ pen, points: [[0.03, 1.08 + i * 0.08], [0.095, 1.09 + i * 0.08]], colour: 'rgba(255,250,240,0.25)', width: 0.012 })
}

function drawBag({ pen, colour }: { pen: Pen; colour: string }) {
  drawLine({ pen, points: [[-0.33, 0.78], [-0.28, 0.93], [-0.23, 0.78]], colour: '#241a14', width: 0.014, soft: true })
  drawForm({ pen, colour, points: [[-0.42, 0.52], [-0.14, 0.52], [-0.17, 0.78], [-0.39, 0.78]] })
  drawLine({ pen, points: [[-0.395, 0.71], [-0.165, 0.71]], colour: 'rgba(10,8,6,0.4)', width: 0.01 })
}
