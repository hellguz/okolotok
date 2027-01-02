import { Vector3 } from 'three/webgpu'
import type { GarlandPiece } from './landmark'
import type { LandmarkJob } from './landmark-job'
import { pickPaint } from './pick-paint'

const sides = 10
/** Length of a leaf and of a step along the bundle */
const [leaf, step] = [0.13, 0.045]

/** Carved bundle of leaves: every leaf rises from below the one before it, and neighbours are shifted by half a leaf */
export function addGarland({ job: { face, ...job }, piece: { path, d, radius, isClosed = false, finish } }: { job: LandmarkJob; piece: GarlandPiece }) {
  const { builder, colour } = pickPaint({ face, ...job }, finish)
  const line = divide(isClosed ? [...path, path[0]] : path)
  const rows = line.map(({ u, y, run, share }, i) => {
    const [before, after] = [line[isClosed && i === 0 ? line.length - 2 : Math.max(i - 1, 0)], line[isClosed && i === line.length - 1 ? 1 : Math.min(i + 1, line.length - 1)]]
    const along = face.point(after.u, after.y, 0).sub(face.point(before.u, before.y, 0)).normalize()
    const across = new Vector3().crossVectors(face.out, along)
    const thick = findRadius({ radius, share })
    return Array.from({ length: sides }, (_, k) => {
      const angle = (k / sides) * Math.PI * 2
      const lift = (run / leaf + (k % 2) * 0.5) % 1
      const size = thick * (0.78 + 0.3 * lift)
      return face.point(u, y, d).addScaledVector(across, -Math.cos(angle) * size).addScaledVector(face.out, Math.sin(angle) * size)
    })
  })
  builder.isSmall = true
  builder.grid({ points: rows, colour, isClosed: true })
  builder.isSmall = false
}

function findRadius({ radius, share }: { radius: number | number[]; share: number }) {
  if (typeof radius === 'number') return radius
  const at = share * (radius.length - 1)
  const i = Math.min(Math.floor(at), radius.length - 2)
  return radius[i] + (radius[i + 1] - radius[i]) * (at - i)
}

/** Points at even distances along the line */
function divide(path: number[][]) {
  const runs = path.slice(1).reduce((sums, [u, y], i) => [...sums, sums[i] + Math.hypot(u - path[i][0], y - path[i][1])], [0])
  const length = runs[runs.length - 1]
  const count = Math.max(Math.round(length / step), 2)
  return Array.from({ length: count + 1 }, (_, n) => {
    const run = (n / count) * length
    const i = Math.min(Math.max(runs.findIndex((end) => end >= run) - 1, 0), path.length - 2)
    const part = (run - runs[i]) / Math.max(runs[i + 1] - runs[i], 1e-6)
    return { u: path[i][0] + (path[i + 1][0] - path[i][0]) * part, y: path[i][1] + (path[i + 1][1] - path[i][1]) * part, run, share: n / count }
  })
}
