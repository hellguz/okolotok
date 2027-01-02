import { Color, Vector3 } from 'three/webgpu'
import { groundHeight } from '../world/ground-height'
import { addArt } from './add-art'
import { addSidewalkBoard } from './add-sidewalk-board'
import { addText } from './add-text'
import type { Coat } from './body-builder'
import { Plane } from './plane'
import type { Board } from './sign-data'
import type { SignKit } from './sign-kit'

const steel: Coat = { colour: new Color('#8f9496'), surface: 'metal' }
const dark: Coat = { colour: new Color('#2f3337') }
const stone: Coat = { colour: new Color('#b8ab98') }
const band: Coat = { colour: new Color('#a39684') }
const roof: Coat = { colour: new Color('#4b3b36') }
const red = new Color('#c86a68')
const districtName = [...'СЕВЕРНЫЙ', '', 'А.О.']

interface BoardJob { kit: SignKit; board: Board; plane: Plane; foot: number }

/** Poster on an object of the street, or a guide board, a stele or letters that stand on their own */
export function addStreetBoard({ kit, board }: { kit: SignKit; board: Board }) {
  const { x, z, angle, spot: [across, height, forward], turn = 0, size, glow, art, both, level } = board
  const ground = level ?? groundHeight({ area: kit.area, x, z })
  const upright = new Plane({ origin: new Vector3(x, ground, z), right: new Vector3(Math.cos(angle), 0, -Math.sin(angle)) })
  const plane = upright.turned({ degrees: turn, x: across, y: height, d: forward })
  const job = { kit, board, plane, foot: -height }
  if (addSidewalkBoard(job)) return
  if (board.structure === 'stele') return addStele(job)
  if (board.structure === 'standing' || board.structure === 'roof-letters') return addStandingLetters(job)
  if (board.structure === 'gantry') addGantry(job)
  if (board.structure === 'notice') addNoticeBoard(job)
  if (board.structure === 'post') addInfoPost(job)
  if (board.post) addPost(job)
  if (board.case) addCase(job)
  const backs = board.case || board.post ? 0.045 : 0
  const behind = board.structure === 'post' ? 0.16 : backs
  addArt({ kit, plane, art, size, d: backs + 0.006, glow })
  if (both) addArt({ kit, plane: plane.turned({ degrees: 180 }), art, size, d: behind + 0.006, glow })
}

/** Flat box around a picture */
function addCase({ kit: { body }, board: { size: [w, h] }, plane }: BoardJob) {
  body.box({ plane, min: [-w / 2 - 0.05, -h / 2 - 0.05, -0.045], max: [w / 2 + 0.05, h / 2 + 0.05, 0.045], coat: dark })
}

function addPost(job: BoardJob) {
  const { kit: { body }, board: { size: [w, h] }, plane, foot } = job
  if (!job.board.case) addCase(job)
  const posts = w > 1.5 ? [-w * 0.32, w * 0.32] : [0]
  for (const x of posts) body.bar({ path: [plane.point(x, foot - 0.2, -0.09), plane.point(x, h / 2, -0.09)], radius: 0.045, coat: steel })
}

/** Dark city post with a lit picture on its front */
function addInfoPost({ kit: { body }, board: { size: [w, h] }, plane, foot }: BoardJob) {
  body.box({ plane, min: [-w / 2 - 0.06, foot - 0.2, -0.16], max: [w / 2 + 0.06, h / 2 + 0.1, 0], coat: dark })
  body.box({ plane, min: [-w / 2 - 0.09, foot - 0.2, -0.19], max: [w / 2 + 0.09, foot + 0.1, 0.03], coat: steel })
}

/** Two posts and beams that carry a direction board above the road edge */
function addGantry({ kit: { body }, board: { size: [w, h] }, plane, foot }: BoardJob) {
  body.box({ plane, min: [-w / 2, -h / 2, -0.03], max: [w / 2, h / 2, 0], coat: steel })
  for (const x of [-w * 0.3, w * 0.3]) body.bar({ path: [plane.point(x, foot - 0.3, -0.2), plane.point(x, h / 2, -0.2)], radius: 0.11, coat: steel })
  for (const y of [-h * 0.3, 0, h * 0.3]) body.box({ plane, min: [-w / 2 + 0.1, y - 0.04, -0.1], max: [w / 2 - 0.1, y + 0.04, -0.03], coat: steel })
}

/** Glazed notice board on two legs with a small roof */
function addNoticeBoard({ kit: { body }, board: { size: [w, h] }, plane, foot }: BoardJob) {
  body.box({ plane, min: [-w / 2 - 0.05, -h / 2 - 0.05, -0.07], max: [w / 2 + 0.05, h / 2 + 0.05, 0], coat: steel })
  body.box({ plane, min: [-w / 2 - 0.1, h / 2 + 0.05, -0.12], max: [w / 2 + 0.1, h / 2 + 0.09, 0.14], coat: dark })
  for (const x of [-w * 0.45, 0, w * 0.45]) body.box({ plane, min: [x - 0.035, foot - 0.2, -0.12], max: [x + 0.035, h / 2, -0.07], coat: dark })
}

/** Tall stone pillar of the district with raised letters one below the other and a tiled hipped roof */
function addStele({ kit, plane, board: { size: [, height] }, foot }: BoardJob) {
  const { body } = kit
  const [half, back, top] = [0.6, -0.72, height / 2 + 0.4]
  body.box({ plane, min: [-half - 0.15, foot - 0.3, back - 0.15], max: [half + 0.15, foot + 0.45, 0.15], coat: band })
  body.box({ plane, min: [-half, foot + 0.45, back], max: [half, top, 0], coat: stone })
  body.box({ plane, min: [-half - 0.08, top, back - 0.08], max: [half + 0.08, top + 0.14, 0.08], coat: band })
  const [x, d0, d1, peak] = [half + 0.24, back - 0.24, 0.24, plane.point(0, top + 0.85, back / 2)]
  const eaves = [plane.point(-x, top + 0.14, d1), plane.point(x, top + 0.14, d1), plane.point(x, top + 0.14, d0), plane.point(-x, top + 0.14, d0)]
  eaves.forEach((corner, i) => body.triangle([corner, eaves[(i + 1) % 4], peak], roof))
  body.quad([...eaves].reverse(), roof)
  const row = height / districtName.length
  districtName.forEach((text, i) => {
    if (!text) return
    const font = 'mont'
    const { width, cap } = kit.glyphs.lay({ text, font })
    const size = Math.min((row * 0.68) / cap, 0.95 / width)
    addText({ kit, plane, text, font, x: (-width * size) / 2, y: height / 2 - row * (i + 0.5) - (cap * size) / 2, size, d: 0.005, colour: red, glow: 0, raised: { deep: 0.05, side: red.clone().multiplyScalar(0.7) } })
  })
}

/** Big letters thick enough to stand by themselves, on a low plinth or on a thin rail along a roof edge */
function addStandingLetters({ kit, board: { size: [w, h], art, glow, structure }, plane, foot }: BoardJob) {
  if (structure === 'standing') kit.body.box({ plane, min: [-w / 2 - 0.1, foot - 0.15, -0.3], max: [w / 2 + 0.1, -h / 2 + 0.05, 0.3], coat: dark })
  else kit.body.box({ plane, min: [-w / 2, -h / 2 - 0.02, 0.02], max: [w / 2, -h / 2 + 0.02, 0.06], coat: steel })
  for (const shape of art) {
    if (shape[0] !== 't') throw new Error('Only letters can stand on their own')
    const [, text, x, y, tall, paint, font, , widest] = shape
    const { width, cap } = kit.glyphs.lay({ text, font })
    const size = Math.min((tall * h) / cap, (widest * w) / width)
    const colour = new Color(paint)
    const job = { kit, text, font, size, colour, glow, raised: { deep: 0.13, side: colour.clone().multiplyScalar(0.7) }, y: (y - 0.5) * h }
    addText({ ...job, plane, x: (x - 0.5) * w - (width * size) / 2, d: 0 })
    // the back closes the letters
    const print = kit.print.at(plane.origin)
    for (const { piece, x: along } of kit.glyphs.lay({ text, font }).pieces) {
      const left = (x - 0.5) * w - (width * size) / 2 + along * size
      for (const [a, b, c] of piece.triangles) print.triangle({ corners: [plane.point(left + a.x * size, job.y + a.y * size, -0.002), plane.point(left + c.x * size, job.y + c.y * size, -0.002), plane.point(left + b.x * size, job.y + b.y * size, -0.002)], uv: kit.atlas.solid, colour, glow: 0 })
    }
  }
}
