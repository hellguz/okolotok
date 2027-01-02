import type { Color } from 'three/webgpu'
import type { FacadeJob, Layer } from './facade-job'

const steps = 12

/** Flat arch over a rectangular hole: wall around it, its underside and a frame that follows it; rise is the height of the arch, back the plane of the glass */
export function addArchHead({ job: { face, layers }, rect: [u0, u1, , y1], rise, back, skin, colour, reveal, frame }: { job: FacadeJob; rect: number[]; rise: number; back: number; skin: Layer; colour: Color; reveal: Color; frame: Color }) {
  const half = (u1 - u0) / 2
  const middle = u0 + half
  const radius = (half * half + rise * rise) / (2 * rise)
  const line = Array.from({ length: steps + 1 }, (_, i) => {
    const across = (i / steps) * 2 - 1
    return [middle + across * half, y1 - radius + Math.sqrt(Math.max(radius * radius - (across * half) ** 2, 0))]
  })
  const front = 0.002
  for (let i = 0; i < steps; i++) {
    const [[a, low], [b, high]] = [line[i], line[i + 1]]
    layers[skin].quad(face.point(a, low, front), face.point(b, high, front), face.point(b, y1, front), face.point(a, y1, front), [a, low, b, y1], colour)
    layers.plaster.quad(face.point(a, low, back), face.point(b, high, back), face.point(b, high, front), face.point(a, low, front), [a, back, b, front], reveal)
    layers.frame.quad(face.point(a, low - 0.07, back + 0.062), face.point(b, high - 0.07, back + 0.062), face.point(b, high, back + 0.062), face.point(a, low, back + 0.062), [0, 0, 1, 0.06], frame)
  }
}
