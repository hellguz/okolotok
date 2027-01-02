import { Face } from '../geometry/face'
import { addBracket } from './add-bracket'
import { addWindow } from './add-window'
import type { FacadeJob, Finish } from './facade-job'

const depth = 1

/** Half-octagon bay standing out over several levels, with windows on its three sides */
export function addBayWindow({ job, finish, u, width, from, to }: { job: FacadeJob; finish: Finish; u: number; width: number; from: number; to: number }) {
  const { layers: { plaster }, style, face, bottom, accent } = job
  const outline = [[u, 0], [u + 0.1 + width * 0.24, depth], [u + width - 0.1 - width * 0.24, depth], [u + width, 0]]
  const [low, high] = [bottom + from * style.floor, bottom + to * style.floor]
  const middles: number[] = []
  for (let i = 0; i < 3; i++) {
    const [a, b] = [outline[i], outline[i + 1]].map(([at, d]) => face.point(at, 0, d))
    const side = new Face({ from: a, to: b })
    const half = Math.min((side.length - 0.35) / 2, 0.8)
    middles.push(side.length / 2)
    for (let level = from; level < to; level++) {
      const base = bottom + level * style.floor
      const isBase = level < finish.baseLevels
      addWindow({ job: { ...job, face: side }, rect: [0, side.length, base, base + style.floor], holes: [[middles[i] - half, middles[i] + half, base + style.sill, base + style.sill + style.window[1]]], colour: isBase ? finish.base : finish.wall, skin: isBase ? finish.baseSkin : finish.skin, width: side.length, options: { hasSill: true, shape: job.side?.bayArch && level === to - 1 ? 'arch' : undefined } })
    }
    for (const y of [low, high]) side.box({ builder: plaster, min: [-0.05, y - 0.15, -0.1], max: [side.length + 0.05, y + 0.15, 0.12], colour: accent })
  }
  if (job.side?.brackets) for (const share of [0.3, 0.7]) addBracket({ builder: plaster, face, u: u + width * share, y: low - 0.15, size: [0.3, 1.1, depth * 0.85], colour: finish.base })
  const spots = (y: number) => outline.map(([at, d]) => face.point(at, y, d))
  const [lower, upper] = [spots(low - 0.15), spots(high + 0.15)]
  plaster.quad(lower[0], lower[3], lower[2], lower[1], [0, 0, width, depth], job.side?.brackets ? finish.base : accent)
  plaster.quad(upper[1], upper[2], upper[3], upper[0], [0, 0, width, depth], accent)
}
