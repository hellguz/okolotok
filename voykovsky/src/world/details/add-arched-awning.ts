import { Color, Vector3 } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import type { ArchedAwningDetail } from './wall-detail'

const steps = 24
const lift = 0.006

/** Sheet bent over an arch in front of a wall, with a strip hanging from its free edge that can carry letters along the curve */
export function addArchedAwning({ job, item }: { job: FacadeJob; item: ArchedAwningDetail }) {
  const { at: [from, to], y: [spring, crown], d: [near, far], drop, scallop = 0, colour, layer = 'metal' } = item
  const { face, layers, traces } = job
  const paint = new Color(colour)
  const spot = (t: number, d: number, down: number) => face.point(from + (to - from) * t, archHeight({ t, spring, crown }) - down, d)
  const places = Array.from({ length: steps + 1 }, (_, i) => i / steps)
  const roof = places.map((t) => [spot(t, near, 0), spot(t, (near + far) / 2, 0), spot(t, far, 0)])
  const front = places.map((t, i) => [spot(t, far, 0), spot(t, far, drop + (i % 2 ? scallop : 0))])
  for (const points of [roof, front]) {
    layers[layer].grid({ points, colour: paint })
    layers[layer].grid({ points: points.map((row) => [...row].reverse()), colour: paint })
  }
  traces.addShelter([[from, near], [to, near], [to, far], [from, far]].map(([u, d]) => face.point(u, spring, d)))
  if (item.text) addLetters({ job, item, text: item.text })
}

function addLetters({ job: { face, layers: { sign }, signs }, item: { at: [from, to], y: [spring, crown], d: [, far], drop, ink = '#ffffff' }, text }: { job: FacadeJob; item: ArchedAwningDetail; text: string }) {
  const place = signs.get(text)
  if (!place) throw new Error(`No sign for ${text}`)
  const [u0, v0, u1, v1] = place
  const width = (to - from) * 0.8
  const height = Math.min(width / 7, drop * 0.9)
  const paint = new Color(ink)
  const spot = (share: number, up: number): Vector3 => {
    const t = 0.1 + share * 0.8
    return face.point(from + (to - from) * t, archHeight({ t, spring, crown }) - drop * 0.5 + (up - 0.5) * height, far + lift)
  }
  for (let i = 0; i < steps; i++) {
    const [a, b] = [i / steps, (i + 1) / steps]
    sign.quad(spot(a, 0), spot(b, 0), spot(b, 1), spot(a, 1), [u0 + (u1 - u0) * a, v0, u0 + (u1 - u0) * b, v1], paint)
  }
}

function archHeight({ t, spring, crown }: { t: number; spring: number; crown: number }) {
  return spring + (crown - spring) * Math.sin(t * Math.PI) ** 0.8
}
