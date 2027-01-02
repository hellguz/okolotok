import { Color } from 'three/webgpu'
import type { Point3, Spot } from '../street/spot'

const frame = new Color('#b9bdbd')
const sheet = new Color('#cfd9d6')
const board = new Color('#7d6b55')
const soil = new Color('#3f3226')
const leaf = new Color('#4c7038')
const tomato = new Color('#b23a22')
const steps = 10
const [half, top, straight] = [1.5, 2.1, 0.75]

/** Arched greenhouse of clear cellular sheets, six metres long, or four with design 1; beds with plants inside */
export function addGreenhouse({ spot, design }: { spot: Spot; design: number }) {
  const long = design ? 2 : 3
  const arc = findArc()
  for (let i = 1; i < arc.length; i++) {
    const [[u, y], [v, h]] = [arc[i - 1], arc[i]]
    spot.quad({ material: 'clearGlass', corners: [[u, y, long], [u, y, -long], [v, h, -long], [v, h, long]], colour: sheet })
  }
  const ribs = long * 2
  for (let i = 0; i <= ribs; i++) spot.tube({ material: 'metal', path: arc.map(([u, y]): Point3 => [u * 0.99, y - 0.01, -long + (i * long * 2) / ribs]), radii: arc.map(() => 0.016), sides: 5, colour: frame })
  for (const k of [2, steps / 2 + 1, steps]) spot.tube({ material: 'metal', path: [[arc[k][0], arc[k][1], -long], [arc[k][0], arc[k][1], long]], radii: [0.013, 0.013], sides: 5, colour: frame })
  for (const end of [-long, long]) {
    const fan = arc.slice(1).map((point, i) => [arc[i], point])
    for (const [[u, y], [v, h]] of fan) spot.quad({ material: 'clearGlass', corners: end > 0 ? [[0, 0.1, end], [u, y, end], [v, h, end], [v, h, end]] : [[0, 0.1, end], [v, h, end], [u, y, end], [u, y, end]], colour: sheet })
    for (const u of [-0.42, 0.42]) spot.box({ material: 'metal', min: [u - 0.014, 0.05, end - 0.014], max: [u + 0.014, 1.96, end + 0.014], colour: frame })
    for (const y of [0.95, 1.9]) spot.box({ material: 'metal', min: [-0.42, y - 0.014, end - 0.014], max: [0.42, y + 0.014, end + 0.014], colour: frame })
  }
  for (const u of [-half, half]) spot.box({ material: 'boards', min: [u - 0.03, -0.2, -long], max: [u + 0.03, 0.16, long], colour: board })
  for (const side of [-1, 1]) {
    const [a, b] = side < 0 ? [-1.42, -0.5] : [0.5, 1.42]
    spot.box({ material: 'hedge', min: [a, -0.1, -long + 0.1], max: [b, 0.18, long - 0.1], colour: soil })
    for (let i = 0; i < long * 4; i++) {
      const [u, w] = [side * (0.78 + (i % 2) * 0.36), -long + 0.35 + i * 0.47]
      const high = 0.95 + ((i * 7) % 5) * 0.11
      spot.turned({ material: 'hedge', at: [u, w], profile: [[0.15, 0.03], [0.4, 0.17], [high * 0.8, 0.2], [high + 0.2, 0.03]], sides: 6, colour: leaf })
      if (i % 3 === 0) spot.turned({ material: 'metal', at: [u + 0.12, w + 0.12], profile: [[0.62, 0.005], [0.65, 0.032], [0.7, 0.005]], sides: 6, colour: tomato })
    }
  }
}

/** Straight foot and round top, from the right over the ridge to the left */
function findArc() {
  const bow = Array.from({ length: steps + 1 }, (_, i): [number, number] => {
    const turn = (Math.PI * i) / steps
    return [Math.cos(turn) * half, straight + Math.sin(turn) * (top - straight)]
  })
  return [[half, 0.1] satisfies [number, number], ...bow, [-half, 0.1] satisfies [number, number]]
}
