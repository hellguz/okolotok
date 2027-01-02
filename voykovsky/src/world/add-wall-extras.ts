import { Color, Vector3 } from 'three/webgpu'
import { Face } from '../geometry/face'
import { addAddressPlate } from './add-address-plate'
import { addCables } from './add-cables'
import { addDownpipe } from './add-downpipe'
import { addWindowUnit } from './add-window-unit'
import type { FacadeJob, FacadePlan } from './facade-job'
import { groundAt } from './ground-at'
import { addPipeDirt } from './weathering/add-pipe-dirt'

const pipeColour = new Color('#8f918f')
/** Free wall that a downpipe needs beside an opening */
const pipeRoom = 0.12
const gasColour = new Color('#c9a227')
const rust = new Color('#6f6a63')
const shaftFrame = new Color('#e4e4df')
const shaftFoot = new Color('#8a4a40')

/** Things fixed to a wall: downpipes, gas pipe, fire ladder and lift shafts */
export function addWallExtras({ job, plan, gaps }: { job: FacadeJob; plan: FacadePlan; gaps: number[][] }) {
  const { side, building, party } = job
  if (building.levels > 4 && !party) addDownpipes({ job, plan, gaps })
  if (party) return
  addAddressPlate({ job, plan, gaps })
  if (building.levels > 4 && !job.isStreet) addCables({ job, plan, gaps })
  if (side?.gasPipe) addGasPipe({ job, plan, gaps })
  if (side?.ladder) addLadder({ job, u: side.ladder * job.face.length })
  if (side?.shafts) for (const { door, u, width } of plan.columns) if (door !== undefined) addLiftShaft({ job, u: u + width + 0.4 })
}

/** Beside a pier, never on a window or a balcony */
function addDownpipes({ job, plan, gaps }: { job: FacadeJob; plan: FacadePlan; gaps: number[][] }) {
  const { face, layers: { metal: builder }, top, side } = job
  const colour = side?.pipes ? new Color(side.pipes) : pipeColour
  const foot = side?.shops?.separate || job.front ? -Infinity : plan.shopTop
  for (let i = 0; i < plan.columns.length; i += 6) {
    const u = i === 0 ? 0.25 : plan.columns[i].u
    const letters = [plan.columns[Math.max(i - 1, 0)].letter, plan.columns[i].letter]
    if (plan.marks[i] || letters.some((letter) => 'GTR'.includes(letter)) || gaps.some(([a, b]) => u > a - 0.4 && u < b + 0.4)) continue
    if (job.signWall && foot < job.signWall.bandHigh) job.signWall.pipes.push(findPipeFoot({ job, u }))
    const below = findPipeFoot({ job, u })
    if (below === u) {
      addDownpipe({ builder, face, u, bottom: Math.max(groundAt(job, u) + 0.2, foot), top: top - 0.35, colour })
      addPipeDirt({ job, u, low: Math.max(groundAt(job, u) + 0.2, foot), high: top - 0.35 })
      continue
    }
    // the pipe steps aside above the shops when it would run across a window
    addDownpipe({ builder, face, u, bottom: plan.shopTop + 0.5, top: top - 0.35, colour })
    builder.tube({ path: [face.point(u, plan.shopTop + 0.55, 0.14), face.point(below, plan.shopTop + 0.2, 0.14)], radii: [0.055, 0.055], sides: 6, colour })
    addDownpipe({ builder, face, u: below, bottom: groundAt(job, below) + 0.2, top: plan.shopTop + 0.25, colour })
    addPipeDirt({ job, u, low: plan.shopTop + 0.5, high: top - 0.35 })
    addPipeDirt({ job, u: below, low: groundAt(job, below) + 0.2, high: plan.shopTop + 0.25 })
  }
}

/** Nearest place beside the doors and windows of a measured front */
function findPipeFoot({ job: { face, front }, u }: { job: FacadeJob; u: number }) {
  if (!front) return u
  const holes = front.holes.map(({ at: [from, to] }) => [face.length - to - pipeRoom, face.length - from + pipeRoom])
  const isFree = (place: number) => place > 0.1 && place < face.length - 0.1 && holes.every(([a, b]) => place <= a || place >= b)
  if (isFree(u)) return u
  return holes.flat().filter(isFree).sort((a, b) => Math.abs(a - u) - Math.abs(b - u)).at(0) ?? u
}

/** Yellow pipe above the ground level windows, rising at both ends of every free stretch */
function addGasPipe({ job, plan, gaps }: { job: FacadeJob; plan: FacadePlan; gaps: number[][] }) {
  const { face, style, layers: { metal }, bottom } = job
  const y = Math.max(bottom + style.floor, plan.shopTop + 0.6) - 0.42
  const stops = [0.6, ...gaps.filter(([, , top]) => top > y - 0.3).flatMap(([a, b]) => [a - 0.5, b + 0.5]).sort((a, b) => a - b), face.length - 0.6]
  for (let i = 0; i + 1 < stops.length; i += 2) {
    const [from, to] = [stops[i], stops[i + 1]]
    if (to - from < 2) continue
    const path = [face.point(from, groundAt(job, from) - 0.1, 0.16), face.point(from, y, 0.16), face.point(to, y, 0.16)]
    for (const [a, b] of [[path[0], path[1]], [path[1], path[2]]] satisfies Vector3[][]) metal.tube({ path: [a, b], radii: [0.035, 0.035], sides: 5, colour: gasColour })
  }
}

function addLadder({ job: { face, layers: { metal: builder }, bottom, top }, u }: { job: FacadeJob; u: number }) {
  for (const side of [-0.3, 0.26]) face.box({ builder, min: [u + side, bottom + 1.6, 0.3], max: [u + side + 0.04, top + 1.2, 0.36], colour: rust, hasBack: true })
  for (let y = bottom + 1.8; y < top + 1; y += 0.36) face.panel({ builder, rect: [u - 0.28, u + 0.28, y, y + 0.03], d: 0.34, uv: [0, 0, 1, 1], colour: rust })
  for (let y = bottom + 2; y < top; y += 3) for (const side of [-0.3, 0.26]) face.box({ builder, min: [u + side, y, 0], max: [u + side + 0.04, y + 0.04, 0.3], colour: rust })
}

/** Glazed shaft added to the outside of a stairwell */
function addLiftShaft({ job, u }: { job: FacadeJob; u: number }) {
  const { face, layers, style, bottom, top } = job
  const [width, depth] = [2.1, 1.9]
  if (u + width > face.length) return
  const ground = groundAt(job, u + width / 2)
  face.box({ builder: layers.plaster, min: [u, ground - 0.6, 0], max: [u + width, bottom + 0.6, depth], colour: shaftFoot })
  face.box({ builder: layers.metal, min: [u - 0.08, top - 0.6, 0], max: [u + width + 0.08, top - 0.3, depth + 0.08], colour: shaftFrame })
  const corners = [[u, 0], [u, depth], [u + width, depth], [u + width, 0]].map(([at, d]) => face.point(at, 0, d))
  for (let i = 0; i < 3; i++) {
    const wall = new Face({ from: corners[i], to: corners[i + 1] })
    addWindowUnit({ layers, face: wall, rect: [0, wall.length, bottom + 0.6, top - 0.6], d: 0, type: 'plain', age: 'white', room: 'stairs', seed: 0.15 })
    for (const at of [0, wall.length - 0.1]) wall.box({ builder: layers.metal, min: [at, bottom + 0.6, 0], max: [at + 0.1, top - 0.6, 0.05], colour: shaftFrame })
    for (let y = bottom + 0.6; y < top - 0.6; y += style.floor / 2) wall.box({ builder: layers.metal, min: [0, y, 0], max: [wall.length, y + 0.08, 0.05], colour: shaftFrame })
  }
}
