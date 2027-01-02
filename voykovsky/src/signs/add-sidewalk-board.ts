import { Color, MathUtils } from 'three/webgpu'
import { addArt } from './add-art'
import type { Coat } from './body-builder'
import { Plane } from './plane'
import type { Board, SidewalkStructure } from './sign-data'
import type { SignKit } from './sign-kit'

interface BoardJob { kit: SignKit; board: Board; plane: Plane; /** Height of the ground below the middle of the board */ foot: number }

const steel: Coat = { colour: new Color('#8f9496'), surface: 'metal' }
const dark: Coat = { colour: new Color('#2f3337') }
const lean = 11 * MathUtils.DEG2RAD
const builders: Record<SidewalkStructure, (job: BoardJob) => void> = { 'a-board': addFoldingBoard, 'beach-flag': addBeachFlag, showcase: addShowcase, stand: addStand, cloth: addCloth, 'wall-case': addWallCase, pillar: addPillar }

/** Boards, flags and cases that shops and theatres put up in a street; false for a board of another kind */
export function addSidewalkBoard(job: BoardJob) {
  const build = Object.entries(builders).find(([name]) => name === job.board.structure)?.[1]
  build?.(job)
  return build !== undefined
}

function findFrame({ frame }: Board): Coat {
  return frame ? { colour: new Color(frame) } : dark
}

/** Two framed boards that lean against each other */
function addFoldingBoard({ kit, board, plane, foot }: BoardJob) {
  const { size: [w, h], art, glow } = board
  const coat = findFrame(board)
  for (const side of [1, -1]) {
    const middle = Math.sin(lean) * h * 0.5 * side
    const leaning = new Plane({
      origin: plane.point(0, 0, middle),
      right: plane.right.clone().multiplyScalar(side),
      up: plane.up.clone().multiplyScalar(Math.cos(lean)).addScaledVector(plane.out, -Math.sin(lean) * side),
    })
    kit.body.box({ plane: leaning, min: [-w / 2 - 0.03, -h / 2 - 0.03, -0.025], max: [w / 2 + 0.03, h / 2 + 0.03, 0], coat })
    for (const x of [-w / 2, w / 2 - 0.03]) kit.body.box({ plane: leaning, min: [x, foot / Math.cos(lean), -0.025], max: [x + 0.03, -h / 2, 0], coat })
    addArt({ kit, plane: leaning, art, size: [w, h], d: 0.006, glow })
  }
}

/** Cloth on a bent pole; the art draws the outline of the cloth */
function addBeachFlag({ kit, board: { size: [w, h], art, glow }, plane, foot }: BoardJob) {
  const pole = [[-w / 2, foot], [-w / 2, h * 0.3], [-w * 0.44, h * 0.42], [-w * 0.2, h * 0.495], [w * 0.12, h * 0.5]].map(([x, y]) => plane.point(x, y, 0))
  kit.body.bar({ path: pole, radius: 0.014, coat: steel })
  kit.body.box({ plane, min: [-w / 2 - 0.22, foot, -0.22], max: [-w / 2 + 0.22, foot + 0.05, 0.22], coat: dark })
  for (const side of [plane, new Plane({ origin: plane.origin, right: plane.right.clone().negate() })]) addArt({ kit, plane: side, art: side === plane ? art : art.map(mirror), size: [w, h], d: 0.004, glow })
}

/** Outlines swap their sides on the back of a flag, words stay readable */
function mirror(shape: Board['art'][number]): Board['art'][number] {
  if (shape[0] === 'p') return ['p', shape[1], shape[2].map((value, i) => (i % 2 ? value : 1 - value))]
  if (shape[0] === 'c') return ['c', 1 - shape[1], shape[2], shape[3], shape[4]]
  if (shape[0] === 'r') return ['r', 1 - shape[3], shape[2], 1 - shape[1], shape[4], shape[5], shape[6]]
  if (shape[0] === 't') return ['t', shape[1], 1 - shape[2], shape[3], shape[4], shape[5], shape[6], shape[7], shape[8]]
  return shape
}

/** Glazed case between two posts */
function addShowcase({ kit, board, plane, foot }: BoardJob) {
  const { size: [w, h] } = board
  const coat = findFrame(board)
  kit.body.box({ plane, min: [-w / 2 - 0.05, -h / 2 - 0.05, -0.06], max: [w / 2 + 0.05, h / 2 + 0.05, 0.02], coat })
  for (const x of [-w / 2 - 0.09, w / 2 + 0.09]) kit.body.box({ plane, min: [x - 0.04, foot - 0.2, -0.06], max: [x + 0.04, h / 2 + 0.12, 0.02], coat })
  addPicture({ job: { kit, board, plane, foot }, front: 0.03, back: 0.07 })
}

/** Framed board on two feet */
function addStand({ kit, board, plane, foot }: BoardJob) {
  const { size: [w, h] } = board
  const coat = findFrame(board)
  kit.body.box({ plane, min: [-w / 2 - 0.04, -h / 2 - 0.04, -0.02], max: [w / 2 + 0.04, h / 2 + 0.04, 0.02], coat })
  for (const x of [-w * 0.38, w * 0.38]) {
    kit.body.box({ plane, min: [x - 0.02, foot, -0.02], max: [x + 0.02, -h / 2, 0.02], coat, hasBack: true })
    kit.body.box({ plane, min: [x - 0.025, foot, -0.25], max: [x + 0.025, foot + 0.04, 0.25], coat })
  }
  addPicture({ job: { kit, board, plane, foot }, front: 0.026, back: 0.026 })
}

/** Printed cloth, stretched flat */
function addCloth({ kit, board, plane, foot }: BoardJob) {
  const { size: [w, h], frame = '#e9e7e1' } = board
  kit.body.box({ plane, min: [-w / 2, -h / 2, -0.012], max: [w / 2, h / 2, 0], coat: { colour: new Color(frame), surface: 'cloth' } })
  addPicture({ job: { kit, board, plane, foot }, front: 0.006, back: 0.018 })
}

function addWallCase({ kit, board, plane, foot }: BoardJob) {
  const { size: [w, h] } = board
  kit.body.box({ plane, min: [-w / 2 - 0.04, -h / 2 - 0.04, -0.03], max: [w / 2 + 0.04, h / 2 + 0.04, 0.04], coat: findFrame(board) })
  addPicture({ job: { kit, board, plane, foot }, front: 0.046, back: 0.046 })
}

/** Slim grey pillar whose cap has the colour of its company */
function addPillar({ kit, board, plane, foot }: BoardJob) {
  const { size: [w, h], frame = '#8f9496' } = board
  kit.body.box({ plane, min: [-w / 2, foot - 0.1, -w], max: [w / 2, h / 2, 0], coat: steel })
  kit.body.box({ plane, min: [-w / 2 - 0.02, h / 2, -w - 0.02], max: [w / 2 + 0.02, h / 2 + 0.3, 0.02], coat: { colour: new Color(frame) } })
  addPicture({ job: { kit, board, plane, foot }, front: 0.006, back: w + 0.006 })
}

function addPicture({ job: { kit, board: { size, art, glow, both }, plane }, front, back }: { job: BoardJob; front: number; back: number }) {
  addArt({ kit, plane, art, size, d: front, glow })
  if (both) addArt({ kit, plane: plane.turned({ degrees: 180 }), art, size, d: back, glow })
}
