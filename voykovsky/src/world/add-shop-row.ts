import { Color } from 'three/webgpu'
import { addArchCorners } from './add-arch-corners'
import { addGalleryShell } from './add-gallery-shell'
import { addReveal } from './add-reveal'
import { addShutter } from './add-shutter'
import { addStoneBlocks } from './add-stone-blocks'
import { addWindowUnit } from './add-window-unit'
import type { ShopRow } from './area'
import type { FacadeJob, FacadePlan, Finish } from './facade-job'
import { findTrade } from './find-trade'
import { groundAt } from './ground-at'
import { pickWindowSeed } from './pick-window-seed'
import { scatter } from './scatter'
import { standOut } from './stand-out'

const shopFrame = new Color('#3c4146')
const concrete = new Color('#a9a69e')
const pale = new Color('#d9d9d4')
const signColour = '#4a3a36'
const signHeight = 0.75
/** Top of separate shop windows above the ground */
const usualHead = 3.05
/** The plinth stands this far over the reveal of an opening; in one plane the two would flicker */
const plinthLap = 0.02

interface Front { job: FacadeJob; row: ShopRow; plan: FacadePlan; finish: Finish; frame: Color; sign: Color }

/** Continuous shop windows from the pavement to a sign band, broken only by ways through and portals */
export function addShopRow({ job, row, plan, finish, gaps }: { job: FacadeJob; row: ShopRow; plan: FacadePlan; finish: Finish; gaps: number[][] }) {
  const { face } = job
  const front = { job: row.gallery ? { ...job, face: standOut({ face: job.face, depth: row.gallery }) } : job, row, plan, finish, frame: row.frame ? new Color(row.frame) : shopFrame, sign: new Color(row.sign ?? signColour) }
  if (job.signWall) Object.assign(job.signWall, { face: front.job.face, ...measureBand({ job, row, plan }) })
  // people go in through the glazed entrance, so no other bay has a door
  const hasEntrance = !!job.side?.glassEntrance
  const shopDoors = new Set(hasEntrance ? [] : [...job.shops.map(({ u }) => u), ...job.doors].map((u) => Math.min(Math.floor(u / plan.width), plan.columns.length - 1)))
  for (const { index, u, width, door } of plan.columns) {
    const pieces = subtract({ from: u, to: u + width, gaps })
    for (const [from, to] of pieces) addShopBay({ front, from, to, hasDoor: shopDoors.has(index) || (!hasEntrance && job.shops.length < 2 && index % 4 === 1), isEntrance: door !== undefined })
  }
  if (!row.separate) for (const [from, to] of subtract({ from: 0, to: face.length, gaps })) addSignBand({ front, from, to })
  if (row.gallery) addGalleryShell({ job, depth: row.gallery, top: plan.shopTop, roof: front.sign, plinth: finish.plinth, frame: front.frame })
}

/** Free strip for signs above the shop windows */
function measureBand({ job, row, plan }: { job: FacadeJob; row: ShopRow; plan: FacadePlan }) {
  if (row.separate) return { bandLow: Math.min(job.bottom + (row.head ?? usualHead), plan.shopTop - signHeight), bandHigh: plan.shopTop - 0.12 }
  return { bandLow: plan.shopTop - signHeight - 0.05, bandHigh: plan.shopTop - 0.05, bandDepth: 0.16, bandColour: new Color(row.sign ?? signColour) }
}

function subtract({ from, to, gaps }: { from: number; to: number; gaps: number[][] }) {
  let pieces = [[from, to]]
  for (const [a, b] of gaps) pieces = pieces.flatMap(([u0, u1]) => (b <= u0 || a >= u1 ? [[u0, u1]] : [[u0, a], [b, u1]].filter(([p, q]) => q - p > 0.15)))
  return pieces
}

function addShopBay({ front, from, to, hasDoor, isEntrance }: { front: Front; from: number; to: number; hasDoor: boolean; isEntrance: boolean }) {
  const { job, row, plan, finish } = front
  const { layers, face, random } = job
  const seed = random()
  const isDoor = hasDoor || isEntrance
  const wanted = row.pier ?? 0.22
  // a door on its own is narrower than a shop window
  const pier = isDoor && row.separate ? Math.max(wanted, (to - from) / 2 - 0.95) : wanted
  const [u0, u1] = to - from > pier * 2 + 0.8 ? [from + pier, to - pier] : [from, from]
  const grounds = [groundAt(job, from), groundAt(job, to)]
  const lowest = Math.min(...grounds)
  const level = plan.feet.find((foot) => from >= foot.from - 0.01 && from < foot.to)?.highest ?? lowest
  const high = Math.min(plan.shopTop - signHeight - 0.1, row.separate && !row.arched ? level + (row.head ?? usualHead) : Infinity)
  // the ledge steps down with the pavement
  const ledge = Math.min(row.separate ? Math.ceil(Math.max(...grounds) / 0.35) * 0.35 + 0.4 : level + 0.5, high - 1.6)
  const sill = isDoor ? Math.min(Math.max(...grounds) + 0.15, high - 2) : ledge
  const skin = layers[finish.baseSkin]
  // piers between the panes and the wall behind the sign
  for (const [a, b, edge] of [[from, u0, 'right'], [u1, to, 'left']] satisfies [number, number, 'left' | 'right'][]) {
    if (b - a < 0.01) continue
    face.panel({ builder: skin, rect: [a, b, lowest - 0.6, plan.shopTop], uv: [a, lowest - 0.6 - job.bottom, b, plan.shopTop - job.bottom], colour: finish.base })
    if (row.blocks && u1 > u0) addStoneBlocks({ builder: layers.plaster, face, rect: [a, b, ledge + 0.05, plan.shopTop - 0.12], edge, colour: finish.base })
    face.box({ builder: layers[finish.plinthSkin], min: [edge === 'left' ? a - plinthLap : a, lowest - 1, -0.2], max: [edge === 'right' ? b + plinthLap : b, ledge, 0.05], colour: finish.plinth })
  }
  if (row.blocks) addLedge({ front, from, to, hole: isDoor ? [u0, u1] : undefined, y: ledge })
  if (u1 - u0 < 0.1) return
  face.panel({ builder: skin, rect: [u0, u1, high, plan.shopTop], uv: [u0, 0, u1, 1], colour: finish.base })
  // below a door only a front, as the floor of the opening is its top
  if (isDoor) face.panel({ builder: layers[finish.plinthSkin], rect: [u0, u1, lowest - 1, sill], uv: [0, 0, u1 - u0, sill - lowest + 1], colour: finish.plinth })
  else face.box({ builder: layers[finish.plinthSkin], min: [u0, lowest - 1, -0.2], max: [u1, sill + plinthLap, 0.05], colour: finish.plinth })
  addReveal({ job, rect: [u0, u1, sill, high], depth: 0.2, colour: row.separate ? finish.base : front.frame })
  job.signWall?.fronts.push({ u0, u1, low: sill, high, isDoor, glass: -0.15 })
  addShopGlass({ front, rect: [u0, u1, sill, high], isDoor, seed })
  if (row.arched && high - sill > (u1 - u0) / 2 + 0.8) addArchCorners({ builder: skin, face, u0, u1, y1: high, d: 0.002, colour: finish.base })
  if (row.separate && scatter(seed, 3) < (row.shutters ?? 0)) addShutter({ builder: layers.metal, face, rect: [u0, u1, sill, high], closed: isDoor || scatter(seed, 4) < 0.5 ? 0 : 1 })
  if (row.blocks) addStoneBlocks({ builder: layers.plaster, face, rect: [u0, u1, high + 0.06, plan.shopTop - 0.12], edge: 'left', colour: finish.base })
  if (row.separate) addBaySign({ front, from, to, y: high + 0.16 })
  if (!isDoor) return
  const middle = (u0 + u1) / 2
  face.box({ builder: layers.plaster, min: [Math.max(middle - 1.05, from), lowest - 0.6, 0], max: [Math.min(middle + 1.05, to), sill, 0.9], colour: concrete })
}

/** Panes over all levels of the front, with a glazed door in the middle of a door bay */
function addShopGlass({ front: { job, row, frame }, rect: [u0, u1, sill, high], isDoor, seed }: { front: Front; rect: number[]; isDoor: boolean; seed: number }) {
  const { layers, face, style, bottom } = job
  const middle = (u0 + u1) / 2
  const [a, b] = [Math.max(middle - 0.9, u0), Math.min(middle + 0.9, u1)]
  for (let level = 0; level < row.levels; level++) {
    const low = level ? bottom + level * style.floor + 0.25 : sill
    const top = level === row.levels - 1 ? high : bottom + (level + 1) * style.floor - 0.25
    if (level) face.box({ builder: layers.metal, min: [u0, low - 0.5, -0.16], max: [u1, low, -0.04], colour: frame })
    const hasDoor = isDoor && !level
    const parts = hasDoor ? [[u0, a], [a, b], [b, u1]] : [[u0, u1]]
    // slivers beside a door are too narrow for a pane
    parts.forEach(([from, to], i) => {
      if (to - from < 0.02) return
      if (to - from < 0.3) return face.box({ builder: layers.frame, min: [from, low, -0.18], max: [to, top, -0.1], colour: frame })
      addWindowUnit({ layers, face, rect: [from, to, low, top], d: -0.15, type: hasDoor && i === 1 ? 'door' : 'shopfront', age: 'steel', room: 'shop', seed: pickWindowSeed({ wall: job.signWall, u: middle, seed: scatter(seed, level), isDoor: hasDoor }), colour: frame, display: hasDoor && i === 1 ? undefined : findTrade({ wall: job.signWall, u: middle })?.display })
    })
    if (hasDoor) face.box({ builder: layers.metal, min: [middle + 0.08, low + 0.8, -0.1], max: [middle + 0.11, low + 1.4, -0.06], colour: pale })
  }
}

/** Thick rounded moulding on top of the plinth */
function addLedge({ front: { job, finish }, from, to, hole, y }: { front: Front; from: number; to: number; hole: number[] | undefined; y: number }) {
  const { layers: { plaster }, face } = job
  const profile = [[-0.22, 0.05], [-0.18, 0.13], [-0.09, 0.17], [0, 0.13], [0.04, 0]]
  for (const [a, b] of hole ? [[from, hole[0]], [hole[1], to]] : [[from, to]]) {
    if (b - a < 0.02) continue
    for (let i = 1; i < profile.length; i++) {
      const [[lift, out], [nextLift, nextOut]] = [profile[i - 1], profile[i]]
      plaster.quad(face.point(a, y + lift, out), face.point(b, y + lift, out), face.point(b, y + nextLift, nextOut), face.point(a, y + nextLift, nextOut), [a, 0, b, 0.1], finish.plinth)
    }
    for (const [end, turn] of [[a, 1], [b, -1]]) {
      const points = profile.map(([lift, out]) => face.point(end, y + lift, out))
      for (let i = 1; i < points.length - 1; i++) plaster.triangle(points[0], turn > 0 ? points[i + 1] : points[i], turn > 0 ? points[i] : points[i + 1], finish.plinth, [0, 0, 0.1, 0, 0.1, 0.1])
    }
  }
}

/** Own sign above the door and the windows of a shop, as wide as the bay */
function addBaySign({ front: { job, row, sign }, from, to, y }: { front: Front; from: number; to: number; y: number }) {
  const { shops, signs, layers, face } = job
  const middle = (from + to) / 2
  const nearest = [...shops].sort((a, b) => Math.abs(a.u - middle) - Math.abs(b.u - middle)).at(0)
  const isNear = nearest && Math.abs(nearest.u - middle) < (to - from) * 0.75
  // two neighbouring bays belong to one shop
  if (!isNear && Math.floor(middle / (to - from)) % 5 === 3) return
  const place = signs.get(isNear ? nearest.name : row.names?.at(Math.floor(middle / (to - from) / 2) % row.names.length) ?? '')
  if (!place) return
  const half = (to - from) * 0.46
  const height = (half * 2) / 7
  face.box({ builder: layers.metal, min: [middle - half - 0.03, y - 0.03, 0], max: [middle + half + 0.03, y + height + 0.03, 0.17], colour: sign })
  face.panel({ builder: layers.sign, rect: [middle - half, middle + half, y, y + height], d: 0.176, uv: place, colour: pale })
}

/** Band above all windows with the trade of every mapped shop on it, without brand names */
function addSignBand({ front: { job, plan, sign }, from, to }: { front: Front; from: number; to: number }) {
  const { layers, face, signs } = job
  const [low, high] = [plan.shopTop - signHeight - 0.05, plan.shopTop - 0.05]
  face.box({ builder: layers.metal, min: [from, low, 0], max: [to, high, 0.16], colour: sign })
  const length = signHeight * 7 * 0.92
  let free = from
  for (const { u, name } of [...job.shops].sort((a, b) => a.u - b.u)) {
    const place = signs.get(name)
    const start = Math.max(Math.min(u - length / 2, to - length), free)
    if (!place || u < from || u > to || start + length > to + 0.01) continue
    face.box({ builder: layers.metal, min: [start, low - 0.03, 0], max: [start + length, high + 0.03, 0.2], colour: sign })
    face.panel({ builder: layers.sign, rect: [start, start + length, low + 0.03, high - 0.03], d: 0.21, uv: place, colour: pale })
    free = start + length + 0.15
  }
}
