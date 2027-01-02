import { Color } from 'three/webgpu'
import type { Point3, Spot } from '../street/spot'

interface Look { half: number; body: Color; band: Color; height: number; axles: [number, number]; doors: [number, number][] }

/** A city bus of twelve metres and a small one of the country lines; axles and doors (from, to) lie along the length, the front is positive */
const looks: Look[] = [
  { half: 5.9, body: new Color('#d8dbdb'), band: new Color('#2c5a96'), height: 2.95, axles: [3.25, -2.9], doors: [[4.05, 5.3], [-0.75, 0.6], [-5.1, -3.9]] },
  { half: 3.6, body: new Color('#dcdcd6'), band: new Color('#3d7a52'), height: 2.8, axles: [1.75, -1.75], doors: [[2.35, 3.15], [-3.05, -2.35]] },
]
const pane = new Color('#151b1f')
const rubber = new Color('#1b1c1d')
const rim = new Color('#b4b7b8')
const lamp = new Color('#e4e6e2')
const amber = new Color('#d98a2a')
const red = new Color('#a3241c')
const [low, half] = [0.32, 1.25]
const [sill, wheel] = [1.32, 0.48]

/** Standing bus without a maker's mark; it drives towards its front and has its doors on the right side as seen from the driver */
export function addParkedBus({ spot, design }: { spot: Spot; design: number }) {
  const look = looks[design % looks.length]
  const { half: long, body, band, height, axles } = look
  addBody({ spot, look })
  const head = height - 0.5
  for (const side of [-1, 1]) {
    const doors = side < 0 ? look.doors : []
    addSide({ spot, side, look, doors, head })
    for (const at of axles) addWheel({ spot, side, at, body })
    spot.box({ material: 'metal', min: side > 0 ? [half - 0.003, 0.62, -long + 0.2] : [-half - 0.008, 0.62, -long + 0.2], max: side > 0 ? [half + 0.008, 0.86, long - 0.45] : [-half + 0.003, 0.86, long - 0.45], colour: band })
    // mirrors hang before the front corners
    spot.tube({ material: 'metal', path: [[side * 1.1, height - 0.25, long - 0.1], [side * 1.32, height - 0.35, long + 0.22], [side * 1.32, height - 0.5, long + 0.24]], radii: [0.02, 0.02, 0.02], sides: 5, colour: rubber })
    spot.box({ material: 'metal', min: [side * 1.32 - 0.1, height - 0.95, long + 0.2], max: [side * 1.32 + 0.1, height - 0.48, long + 0.29], colour: rubber })
    spot.box({ material: 'glow', min: [side * 0.92 - 0.2, 0.62, long - 0.01], max: [side * 0.92 + 0.2, 0.8, long + 0.012], colour: lamp })
    spot.box({ material: 'metal', min: [side * 1.02 - 0.08, 0.84, long - 0.02], max: [side * 1.02 + 0.08, 0.91, long + 0.01], colour: amber })
    spot.box({ material: 'metal', min: [side * 1.05 - 0.08, 0.75, -long - 0.012], max: [side * 1.05 + 0.08, 1.2, -long + 0.02], colour: red })
  }
  addEnd({ spot, at: long + 0.012, isFront: true, height, band })
  addEnd({ spot, at: -long - 0.012, isFront: false, height, band })
  spot.box({ material: 'metal', min: [-0.8, height - 0.02, -long * 0.45], max: [0.8, height + 0.2, -long * 0.45 + 1.7], colour: body })
  spot.box({ material: 'metal', min: [-1.1, 0.28, -long + 0.2], max: [1.1, 0.5, long - 0.2], colour: rubber })
}

/** Rounded skin: the same section along the length, drawn in at both ends */
function addBody({ spot, look: { half: long, body, height } }: { spot: Spot; look: Look }) {
  const right: [number, number][] = [[half - 0.04, low], [half, low + 0.12], [half, height - 0.42], [half - 0.05, height - 0.18], [half - 0.18, height - 0.05], [half - 0.45, height]]
  const section = [...right, ...right.toReversed().map(([u, y]): [number, number] => [-u, y])]
  const rings = [[long, 0.12], [long - 0.04, 0.05], [long - 0.16, 0], [-long + 0.12, 0], [-long + 0.03, 0.04], [-long, 0.1]]
  const shrink = ({ point: [u, y], by }: { point: [number, number]; by: number }): [number, number] => [u - Math.sign(u) * by, y > height / 2 ? y - by : y + by * 0.4]
  spot.skin({ material: 'metal', points: section.map((point) => rings.map(([w, by]): Point3 => [...shrink({ point, by }), w])), colour: body })
  for (const [w, by] of [rings[0], rings[rings.length - 1]]) spot.slab({ material: 'metal', outline: section.map((point) => shrink({ point, by })), from: w - 0.005, to: w + 0.005, colour: body })
}

function addSide({ spot, side, look: { half: long, body }, doors, head }: { spot: Spot; side: number; look: Look; doors: [number, number][]; head: number }) {
  const u = side * (half + 0.006)
  const pieces: { from: number; to: number; y0: number }[] = []
  const cuts = [-long + 0.35, ...doors.toSorted((a, b) => a[0] - b[0]).flat(), long - 0.42]
  for (let i = 1; i < cuts.length; i++) {
    const isDoor = i % 2 === 0
    const [from, to] = [cuts[i - 1] + 0.04, cuts[i] - 0.04]
    const count = isDoor ? 2 : Math.max(Math.round((to - from) / 1.45), 1)
    for (let k = 0; k < count; k++) pieces.push({ from: from + ((to - from) * k) / count + 0.03, to: from + ((to - from) * (k + 1)) / count - 0.03, y0: isDoor ? low + 0.14 : sill })
  }
  // one dark band behind all panes, as bonded windows look
  for (const { from, to, y0 } of pieces) {
    if (to - from < 0.15) continue
    const [a, b] = side > 0 ? [to, from] : [from, to]
    spot.quad({ material: 'darkGlass', corners: [[u, y0, a], [u, y0, b], [u, head, b], [u, head, a]], colour: pane })
  }
  for (const [from, to] of doors) {
    for (const at of [from, (from + to) / 2, to]) spot.box({ material: 'metal', min: [side > 0 ? half : -half - 0.02, low + 0.08, at - 0.025], max: [side > 0 ? half + 0.02 : -half, head + 0.05, at + 0.025], colour: rubber })
    spot.box({ material: 'metal', min: [side > 0 ? half : -half - 0.02, head, from], max: [side > 0 ? half + 0.02 : -half, head + 0.06, to], colour: body })
  }
}

function addEnd({ spot, at, isFront, height, band }: { spot: Spot; at: number; isFront: boolean; height: number; band: Color }) {
  const [a, b] = isFront ? [-1.08, 1.08] : [1.08, -1.08]
  const [y0, y1] = isFront ? [1.12, height - 0.5] : [1.55, height - 0.55]
  spot.quad({ material: 'darkGlass', corners: [[a, y0, at], [b, y0, at], [b * 0.97, y1, at], [a * 0.97, y1, at]], colour: pane })
  if (isFront) {
    spot.quad({ material: 'metal', corners: [[-0.95, height - 0.46, at], [0.95, height - 0.46, at], [0.95, height - 0.2, at], [-0.95, height - 0.2, at]], colour: rubber })
    for (const side of [-1, 1]) spot.tube({ material: 'metal', path: [[side * 0.2, 1.08, at + 0.02], [side * 0.75, 1.5, at + 0.03]], radii: [0.012, 0.008], sides: 4, colour: rubber })
  }
  const [from, to] = isFront ? [at - 0.02, at + 0.05] : [at - 0.05, at + 0.02]
  spot.box({ material: 'metal', min: [-1.12, 0.34, from], max: [1.12, 0.56, to], colour: isFront ? band : rubber })
  spot.box({ material: 'metal', min: [-0.26, 0.4, isFront ? to : from - 0.01], max: [0.26, 0.51, isFront ? to + 0.01 : from], colour: lamp })
}

function addWheel({ spot, side, at, body }: { spot: Spot; side: number; at: number; body: Color }) {
  const steps = 12
  // dark arch on the skin with the wheel inside
  const arch = Array.from({ length: steps + 1 }, (_, k): [number, number] => [at + Math.cos((k / steps) * Math.PI) * 0.6, wheel + Math.sin((k / steps) * Math.PI) * 0.6])
  const u = side * (half + 0.01)
  arch.slice(1).forEach(([w, y], k) => {
    const [v, h] = arch[k]
    const [p, q]: [Point3, Point3] = side > 0 ? [[u, h, v], [u, y, w]] : [[u, y, w], [u, h, v]]
    spot.quad({ material: 'metal', corners: side > 0 ? [[u, wheel - 0.17, at], q, p, p] : [[u, wheel - 0.17, at], q, p, p], colour: rubber })
  })
  const edge = side * (half + 0.025)
  spot.tube({ material: 'metal', path: [[side * 0.95, wheel, at], [edge - side * 0.02, wheel, at], [edge, wheel, at], [edge + side * 0.002, wheel, at]], radii: [wheel, wheel, wheel - 0.03, 0.29], sides: 20, colour: rubber })
  spot.tube({ material: 'metal', path: [[edge, wheel, at], [edge + side * 0.004, wheel, at], [edge - side * 0.05, wheel, at], [edge - side * 0.048, wheel, at]], radii: [0.3, 0.28, 0.2, 0.001], sides: 16, colour: rim })
  spot.tube({ material: 'metal', path: [[edge - side * 0.05, wheel, at], [edge + side * 0.02, wheel, at], [edge + side * 0.022, wheel, at]], radii: [0.1, 0.09, 0.001], sides: 10, colour: body })
}
