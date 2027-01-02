import { Color } from 'three/webgpu'
import type { WallJob } from './village-house'

const course = 0.235
const bulge = 0.085
const past = 0.24
const moss = new Color('#8a8468')
/** Height share and depth of the round front of a log */
const round = [[0, 0], [0.14, 0.62], [0.5, 1], [0.86, 0.62], [1, 0]]

/** Round logs with notched corners, left open where the holes (u0, u1, y0, y1) are; odd walls lie half a log higher */
export function addLogs({ job, from, to, holes, colour, isOdd }: { job: WallJob; from: number; to: number; holes: number[][]; colour: Color; isOdd: boolean }) {
  const { face, layers: { timber } } = job
  const start = from + (isOdd ? course / 2 : 0)
  if (isOdd) face.panel({ builder: timber, rect: [0, face.length, from, start], d: 0.02, uv: [0, 0, 0.12, face.length], colour })
  for (let y = start, i = 0; y < to - 0.03; y += course, i++) {
    const top = Math.min(y + course, to)
    const tone = colour.clone().multiplyScalar(0.88 + ((i * 7 + (isOdd ? 3 : 0)) % 5) * 0.055)
    const cuts = holes.filter((hole) => hole[2] < top - 0.02 && hole[3] > y + 0.02).sort((a, b) => a[0] - b[0])
    const edges = [-past, ...cuts.flatMap(([a, b]) => [a - 0.02, b + 0.02]), face.length + past]
    for (let k = 0; k < edges.length; k += 2) addLog({ job, rect: [edges[k], edges[k + 1], y, top], colour: tone, hasEnds: [k === 0, k === edges.length - 2] })
  }
}

function addLog({ job: { face, layers: { timber } }, rect: [u0, u1, y0, y1], colour, hasEnds }: { job: WallJob; rect: number[]; colour: Color; hasEnds: boolean[] }) {
  const height = y1 - y0
  for (let i = 1; i < round.length; i++) {
    const [[s0, d0], [s1, d1]] = [round[i - 1], round[i]]
    // the grain of the scan stands upright, so the map lies on its side
    const [a, b, c, d] = [face.point(u0, y0 + s0 * height, d0 * bulge), face.point(u1, y0 + s0 * height, d0 * bulge), face.point(u1, y0 + s1 * height, d1 * bulge), face.point(u0, y0 + s1 * height, d1 * bulge)]
    timber.triangle(a, b, c, colour, [s0 * height + y0, u0, s0 * height + y0, u1, s1 * height + y0, u1])
    timber.triangle(a, c, d, colour, [s0 * height + y0, u0, s1 * height + y0, u1, s1 * height + y0, u0])
  }
  const end = colour.clone().lerp(moss, 0.45)
  for (const [isEnd, u, turn] of [[hasEnds[0], u0, -1], [hasEnds[1], u1, 1]] satisfies [boolean, number, number][]) {
    if (!isEnd) continue
    const rim = Array.from({ length: 8 }, (_, k) => [Math.cos((k / 8) * Math.PI * 2) * 0.115 - 0.03, Math.sin((k / 8) * Math.PI * 2) * 0.115 + height / 2])
    timber.isSmall = true
    rim.forEach(([d, y], k) => {
      const [e, h] = rim[(k + 1) % 8]
      const [p, q, r] = [face.point(u, y0 + height / 2, -0.03), face.point(u, y0 + y, d), face.point(u, y0 + h, e)]
      timber.triangle(p, turn > 0 ? r : q, turn > 0 ? q : r, end, [0, 0, y, d, h, e])
      const inner = turn > 0 ? u - past : u + past
      const [s, t] = [face.point(inner, y0 + y, d), face.point(inner, y0 + h, e)]
      if (turn > 0) timber.quad(q, s, t, r, [0, 0, 0.09, past], colour)
      else timber.quad(s, q, r, t, [0, 0, 0.09, past], colour)
    })
    timber.isSmall = false
  }
}
