import { Color } from 'three/webgpu'
import type { Point3, Spot } from '../street/spot'

const clockFace = new Color('#f4f3ec')
const black = new Color('#1a1c1e')

/** Dial of a clock that faces along the front, side 1 or -1; it always shows ten past ten */
export function addDial({ spot, u, y, radius, side }: { spot: Spot; u: number; y: number; radius: number; side: number }) {
  const size = radius / 0.3
  addDisc({ spot, u, y, radius, side })
  for (let k = 0; k < 12; k++) addHand({ spot, u: u + side * 0.004, y, side, turn: k / 12, from: 0.235 * size, to: 0.275 * size, half: (k % 3 ? 0.007 : 0.013) * size })
  addHand({ spot, u: u + side * 0.006, y, side, turn: 10.17 / 12, from: -0.03 * size, to: 0.15 * size, half: 0.011 * size })
  addHand({ spot, u: u + side * 0.008, y, side, turn: 10 / 60, from: -0.04 * size, to: 0.235 * size, half: 0.008 * size })
}

function addDisc({ spot, u, y, radius, side }: { spot: Spot; u: number; y: number; radius: number; side: number }) {
  const count = 28
  for (let k = 0; k < count; k++) {
    const [a, b] = [k, k + 1].map((i): Point3 => [u, y + Math.sin((i / count) * Math.PI * 2) * radius, -side * Math.cos((i / count) * Math.PI * 2) * radius])
    spot.quad({ material: 'glow', corners: [[u, y, 0], a, b, b], colour: clockFace })
  }
}

/** Flat bar from the middle outwards; turn is the share of the dial from its top, clockwise as seen from the front */
function addHand({ spot, u, y, side, turn, from, to, half }: { spot: Spot; u: number; y: number; side: number; turn: number; from: number; to: number; half: number }) {
  const angle = turn * Math.PI * 2
  const [across, up] = [Math.sin(angle), Math.cos(angle)]
  const corners = [[-half, from], [half, from], [half, to], [-half, to]].map(([s, r]): Point3 => [u, y + up * r - across * s, -side * (across * r + up * s)])
  spot.quad({ material: 'paint', corners: [corners[0], corners[1], corners[2], corners[3]], colour: black })
}
