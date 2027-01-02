import { Color } from 'three/webgpu'
import { scatter } from '../scatter'
import type { Spot } from './spot'

const dark = new Color('#26292b')
const steel = new Color('#a9adae')
const glass = new Color('#1c252c')
const wares = ['#8d887c', '#6e3430', '#3f566b', '#94784a', '#a39e92', '#5d4456', '#4d6355', '#2c2f33', '#77736a', '#5b5f63'].map((colour) => new Color(colour))
const rowHeight = 0.265
const place = 0.165

/** Magazines and small wares in rows behind the pane of a kiosk; what lies there is a guess */
export function addMagazineRacks({ spot, from, to, low, high, depth }: { spot: Spot; from: number; to: number; low: number; high: number; depth: number }) {
  spot.box({ material: 'metal', min: [from, low, depth], max: [to, high, depth + 0.025], colour: dark })
  const rows = Math.floor((high - low) / rowHeight)
  const columns = Math.floor((to - from) / place)
  for (let row = 0; row < rows; row++) {
    const shelf = low + 0.03 + row * rowHeight
    spot.box({ material: 'metal', min: [from, shelf - 0.025, depth + 0.02], max: [to, shelf, depth + 0.06], colour: steel })
    for (let i = 0; i < columns; i++) addWare({ spot, left: from + 0.02 + i * place, shelf, depth: depth + 0.045, i, row })
  }
  spot.quad({ material: 'clearGlass', corners: [[from, low, depth + 0.07], [to, low, depth + 0.07], [to, high, depth + 0.07], [from, high, depth + 0.07]], colour: glass })
}

/** One cover or pack with a field for its title */
function addWare({ spot, left, shelf, depth, i, row }: { spot: Spot; left: number; shelf: number; depth: number; i: number; row: number }) {
  const tall = 0.17 + scatter(i * 7 + row, 3) * 0.06
  const colour = wares[Math.floor(scatter(i + row * 13, spot.origin.x) * wares.length)]
  spot.quad({ material: 'metal', corners: [[left, shelf, depth], [left + 0.145, shelf, depth], [left + 0.145, shelf + tall, depth - 0.01], [left, shelf + tall, depth - 0.01]], colour })
  const [foot, head] = scatter(i, row) < 0.6 ? [shelf + tall * 0.74, shelf + tall * 0.92] : [shelf + tall * 0.2, shelf + tall * 0.5]
  spot.quad({ material: 'metal', corners: [[left + 0.015, foot, depth + 0.003], [left + 0.13, foot, depth + 0.003], [left + 0.13, head, depth - 0.001], [left + 0.015, head, depth - 0.001]], colour: wares[Math.floor(scatter(i * 3 + row, 8) * wares.length)] })
}
