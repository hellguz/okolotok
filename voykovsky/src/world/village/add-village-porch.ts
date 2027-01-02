import { Color, Vector3 } from 'three/webgpu'
import { Face } from '../../geometry/face'
import { addWindowUnit } from '../add-window-unit'
import { addOpenWall } from './add-open-wall'
import type { WallJob } from './village-house'

const steel = new Color('#5b3a2a')
const step = new Color('#a09c92')
const handle = new Color('#b9b9b4')
const deep = 1.7

interface Porch { job: WallJob; u: number; /** Height of the floor inside and of the ground */ floor: number; ground: number; kind: 'glazed' | 'open' | 'none'; colour: Color; trim: Color; roof: Color; isOld: boolean; seed: number }

/** Entrance with its steps: behind a closed room with small panes, under a roof on posts or under a plain canopy */
export function addVillagePorch({ job, u, floor, ground, kind, colour, trim, roof, isOld, seed }: Porch) {
  const { face, layers } = job
  if (kind !== 'glazed') {
    addDoor({ job, u, floor, trim })
    addSteps({ job, u, floor, ground, from: 0 })
    addCanopy({ job, u, floor, trim, roof, hasPosts: kind === 'open', ground })
    return
  }
  const half = 1.35
  const [low, high] = [floor + 2.05, floor + 2.42]
  const corners = [[u - half, 0], [u - half, deep], [u + half, deep], [u + half, 0]].map(([a, d]) => face.point(a, 0, d))
  const walls = [0, 1, 2].map((i) => new Face({ from: corners[i], to: corners[i + 1] }))
  walls.forEach((wall, i) => {
    const own = { layers, face: wall }
    const isFront = i === 1
    const doorEnd = isFront ? 1.12 : 0.12
    const glazing = [isFront ? doorEnd + 0.12 : 0.12, wall.length - 0.12, floor + 0.85, low - 0.12]
    addOpenWall({ job: own, skin: 'boards', from: ground - 0.2, to: low, holes: [glazing], colour, depth: 0.05 })
    addWindowUnit({ layers, face: wall, rect: glazing, d: -0.05, room: 'balcony', age: isOld ? 'wood' : 'white', seed: seed * 0.5 + i * 0.13, colour: trim, panes: isFront ? [3, 3] : [4, 3] })
    for (const [a, b, c, d] of [[0, 0.1, ground, low], [wall.length - 0.1, wall.length, ground, low], [0, wall.length, floor + 0.76, floor + 0.86], [0, wall.length, low - 0.13, low]]) wall.box({ builder: layers.boards, min: [a, c, 0], max: [b, d, 0.03], colour: trim })
    if (isFront) addDoor({ job: own, u: 0.6, floor, trim })
    else {
      // the side closes up to its slanting roof
      const inner = i === 0 ? 0 : wall.length
      layers.boards.triangle(wall.point(0, low, 0), wall.point(wall.length, low, 0), wall.point(inner, high, 0), colour, [0, 0, wall.length, 0, inner, high - low])
    }
  })
  addSlope({ job, u, half: half + 0.2, low: low - 0.02, high: high + 0.05, out: deep + 0.25, roof, trim })
  const front = walls[1]
  addSteps({ job: { layers, face: front }, u: 0.6, floor, ground, from: 0 })
}

function addDoor({ job: { face, layers: { metal, boards } }, u, floor, trim }: { job: WallJob; u: number; floor: number; trim: Color }) {
  face.box({ builder: metal, min: [u - 0.44, floor, 0], max: [u + 0.44, floor + 2, 0.05], colour: steel })
  for (const [from, to] of [[0.18, 0.85], [1, 1.82]]) face.box({ builder: metal, min: [u - 0.3, floor + from, 0.05], max: [u + 0.3, floor + to, 0.062], colour: steel.clone().multiplyScalar(1.18) })
  face.box({ builder: metal, min: [u + 0.31, floor + 0.95, 0.05], max: [u + 0.4, floor + 0.99, 0.11], colour: handle })
  for (const [a, b, c, d] of [[-0.54, -0.44, 0, 2.1], [0.44, 0.54, 0, 2.1], [-0.44, 0.44, 2, 2.1]]) face.box({ builder: boards, min: [u + a, floor + c, 0], max: [u + b, floor + d, 0.075], colour: trim })
}

function addSteps({ job: { face, layers: { plaster } }, u, floor, ground, from }: { job: WallJob; u: number; floor: number; ground: number; from: number }) {
  const count = Math.max(Math.round((floor - ground) / 0.17), 1)
  for (let i = 0; i < count; i++) {
    const depth = from + 0.75 + (count - 1 - i) * 0.28
    const top = ground + ((floor - ground - 0.02) * (i + 1)) / count
    face.box({ builder: plaster, min: [u - 0.75, i ? top - (floor - ground) / count : ground - 0.3, 0], max: [u + 0.75, top, depth], colour: step })
  }
}

function addCanopy({ job, u, floor, trim, roof, hasPosts, ground }: { job: WallJob; u: number; floor: number; trim: Color; roof: Color; hasPosts: boolean; ground: number }) {
  const { face, layers: { boards, metal } } = job
  const [half, out] = hasPosts ? [1.05, 1.5] : [0.8, 0.95]
  const [low, high] = [floor + 2.28, floor + 2.28 + out * 0.3]
  addSlope({ job, u, half, low, high, out, roof, trim })
  for (const side of [-1, 1]) {
    const at = u + side * (half - 0.12)
    if (hasPosts) {
      face.box({ builder: boards, min: [at - 0.05, ground - 0.2, out - 0.25], max: [at + 0.05, low + 0.03, out - 0.15], colour: trim, hasBack: true })
      face.box({ builder: boards, min: [at - 0.025, floor + 0.85, 0], max: [at + 0.025, floor + 0.93, out - 0.2], colour: trim })
      for (let d = 0.12; d < out - 0.25; d += 0.16) face.box({ builder: boards, min: [at - 0.015, floor, d], max: [at + 0.015, floor + 0.85, d + 0.035], colour: trim, hasBack: true })
    } else metal.tube({ path: [face.point(at, low - 0.5, 0.02), face.point(at, low + 0.02, out - 0.12)], radii: [0.014, 0.014], sides: 5, colour: trim })
  }
}

function addSlope({ job: { face, layers: { roofMetal, boards } }, u, half, low, high, out, roof, trim }: { job: WallJob; u: number; half: number; low: number; high: number; out: number; roof: Color; trim: Color }) {
  const rise = Math.hypot(out, high - low)
  const [a, b] = [u - half, u + half]
  roofMetal.quad(face.point(a, low + 0.04, out), face.point(b, low + 0.04, out), face.point(b, high + 0.04, 0), face.point(a, high + 0.04, 0), [0, 0, half * 2, rise], roof)
  boards.quad(face.point(b, low, out), face.point(a, low, out), face.point(a, high, 0), face.point(b, high, 0), [0, 0, half * 2, rise], trim)
  face.box({ builder: boards, min: [a, low - 0.07, out - 0.02], max: [b, low + 0.045, out], colour: trim, hasBack: true })
  for (const side of [a, b]) {
    const [near, far] = [new Vector3(), new Vector3()].map((_, i) => face.point(side, i ? high : low, i ? 0 : out))
    const [p, q] = [near.clone().setY(near.y - 0.07), far.clone().setY(far.y - 0.07)]
    const [r, s] = [far.clone().setY(far.y + 0.045), near.clone().setY(near.y + 0.045)]
    if (side === a) boards.quad(q, p, s, r, [0, 0, rise, 0.11], trim)
    else boards.quad(p, q, r, s, [0, 0, rise, 0.11], trim)
  }
}
