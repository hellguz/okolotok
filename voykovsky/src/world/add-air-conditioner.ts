import { Color, Vector3 } from 'three/webgpu'
import type { Face } from '../geometry/face'
import type { Layers } from './facade-job'

const shells = ['#d9d9d4', '#cfcabc', '#c4c3bd'].map((c) => new Color(c))
const dark = new Color('#3a3c3d')
const steel = new Color('#8f918f')
const cable = new Color('#d4d2ca')
const sides = 10

/** Outdoor unit on two brackets with a fan and the pipe that runs back into the apartment; u and y are its lower left corner, size its width, height and how far it stands out */
export function addAirConditioner({ layers: { metal: builder }, face, u, y, seed, size: [width, height, front] = [0.78, 0.54, 0.4], fans = 1 }: { layers: Layers; face: Face; u: number; y: number; seed: number; size?: [number, number, number]; fans?: number }) {
  face.box({ builder, min: [u, y, 0.12], max: [u + width, y + height, front], colour: shells[Math.floor(seed * shells.length)], hasBack: true })
  for (const at of [0.12, width - 0.16]) {
    face.box({ builder, min: [u + at, y - 0.04, 0], max: [u + at + 0.04, y, front], colour: steel })
    face.box({ builder, min: [u + at, y - 0.3, 0], max: [u + at + 0.04, y - 0.04, 0.03], colour: steel })
  }
  const [part, radius] = [width / fans, Math.min(height * 0.39, (width / fans) * 0.42)]
  for (let i = 0; i < fans; i++) addFan({ builder, face, u: u + part * (i + (fans > 1 ? 0.5 : 0.38)), y: y + height / 2, d: front, radius })
  const sag = 0.12 + seed * 0.35
  const path = [[width, 0.12], [width + 0.09, -sag * 0.6], [width + 0.16, -sag], [width + 0.2, 0.1]].map(([a, b]) => face.point(u + a, y + b, 0.05)) satisfies Vector3[]
  builder.tube({ path, radii: path.map(() => 0.018), sides: 4, colour: cable })
}

/** Dark round opening with two bars of its guard */
function addFan({ builder, face, u, y, d, radius }: { builder: Layers['metal']; face: Face; u: number; y: number; d: number; radius: number }) {
  const rim = Array.from({ length: sides }, (_, i) => face.point(u + Math.cos((i / sides) * Math.PI * 2) * radius, y + Math.sin((i / sides) * Math.PI * 2) * radius, d + 0.006))
  rim.forEach((point, i) => builder.triangle(face.point(u, y, d + 0.006), point, rim[(i + 1) % sides], dark, [0, 0, 1, 0, 1, 1]))
  for (const lift of [-radius / 3, radius / 3]) face.panel({ builder, rect: [u - radius * 0.9, u + radius * 0.9, y + lift - 0.008, y + lift + 0.008], d: d + 0.012, uv: [0, 0, 1, 1], colour: steel })
}
