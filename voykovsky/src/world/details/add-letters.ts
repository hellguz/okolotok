import { Color } from 'three/webgpu'
import { letterKey } from '../../materials/letter-key'
import type { FacadeJob } from '../facade-job'
import type { LettersDetail } from './wall-detail'

const layers = 4
/** Shade of the sides of the letters */
const sideShade = 0.55

/** Raised letters without a board: a few layers behind the front stand for their sides */
export function addLetters({ job: { face, layers: { sign }, signs }, item: { at, y, d = [0, 0], corners, text, colour } }: { job: Pick<FacadeJob, 'face' | 'layers' | 'signs'>; item: LettersDetail }) {
  const place = signs.get(letterKey(text))
  if (!place) throw new Error(`No letters for ${text}`)
  const front = new Color(colour)
  if (corners) {
    const [a, b, c, e] = corners.map(([u, height, out]) => face.point(u, height, out))
    sign.quad(a, b, c, e, place, front)
    return
  }
  if (!at || !y) throw new Error(`Letters ${text} have no place`)
  const side = front.clone().multiplyScalar(sideShade)
  for (let i = 0; i < layers; i++) face.panel({ builder: sign, rect: [...at, ...y], d: d[0] + ((d[1] - d[0]) * i) / (layers - 1), uv: place, colour: i === layers - 1 ? front : side })
}
