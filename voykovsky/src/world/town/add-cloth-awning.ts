import { Color } from 'three/webgpu'
import { scatter } from '../scatter'
import type { TownJob } from './town-job'

const cloths = ['#7d2f2a', '#3f5a48', '#8a7a5a', '#39495e', '#9a6a35'].map((c) => new Color(c))
const pale = new Color('#d9d2c0')
const steel = new Color('#6e7274')
const [reach, drop, valance, stripe] = [1.15, 0.5, 0.2, 0.28]

/** Striped or plain cloth on two arms over a shop window */
export function addClothAwning({ job: { face, layers: { plaster, metal }, building: { id }, traces }, u0, u1, y }: { job: TownJob; u0: number; u1: number; y: number }) {
  const cloth = cloths[Math.floor(scatter(id % 9973, 62) * cloths.length)]
  const isStriped = scatter(id % 9973, 63) < 0.45
  const count = isStriped ? Math.max(Math.round((u1 - u0) / stripe), 1) : 1
  for (let i = 0; i < count; i++) {
    const [a, b] = [i, i + 1].map((k) => u0 + ((u1 - u0) * k) / count)
    const colour = i % 2 ? pale : cloth
    const uv = [a, 0, b, 1.25]
    const [p, q, r, s] = [face.point(a, y - drop, reach), face.point(b, y - drop, reach), face.point(b, y, 0.07), face.point(a, y, 0.07)]
    const [t, v] = [face.point(a, y - drop - valance, reach), face.point(b, y - drop - valance, reach)]
    plaster.quad(p, q, r, s, uv, colour)
    plaster.quad(q, p, s, r, uv, colour)
    plaster.quad(t, v, q, p, uv, colour)
    plaster.quad(v, t, p, q, uv, colour)
  }
  for (const u of [u0 + 0.08, u1 - 0.08]) metal.tube({ path: [face.point(u, y - drop - 0.35, 0.02), face.point(u, y - drop - 0.03, reach - 0.04)], radii: [0.014, 0.014], sides: 4, colour: steel })
  metal.tube({ path: [face.point(u0, y + 0.03, 0.08), face.point(u1, y + 0.03, 0.08)], radii: [0.05, 0.05], sides: 6, colour: steel })
  traces.addShelter([[u0, 0], [u1, 0], [u1, reach], [u0, reach]].map(([u, d]) => face.point(u, y - drop / 2, d)))
}
