import { Color } from 'three/webgpu'
import { addAirConditioner } from './add-air-conditioner'
import { addAwning } from './add-awning'
import { addBalcony } from './add-balcony'
import { addBayWindow } from './add-bay-window'
import { addDoor } from './add-door'
import { addFittings } from './add-fittings'
import { addGlassEntrance } from './add-glass-entrance'
import { addLoggia } from './add-loggia'
import { addMeasuredFront } from './add-measured-front'
import { addPassageFrame } from './add-passage-frame'
import { addPorch } from './add-porch'
import { addPortal } from './add-portal'
import { addRoofline } from './add-roofline'
import { addShopRow } from './add-shop-row'
import { addSkin } from './add-skin'
import { addStairPorch } from './add-stair-porch'
import { addStoneBlocks } from './add-stone-blocks'
import { addWallExtras } from './add-wall-extras'
import { addWallMarks } from './add-wall-marks'
import { addWindow } from './add-window'
import type { Portal, ShopRow } from './area'
import type { Column, FacadeJob, FacadePlan, Finish, Layer, Opening } from './facade-job'
import { findPassage } from './find-passage'
import { groundAt } from './ground-at'
import { pickFinish } from './pick-finish'
import { planFacade } from './plan-facade'
import { addUnitDirt } from './weathering/add-unit-dirt'

export type { FacadeJob, Layer, Layers, Opening } from './facade-job'

const acColour = new Color('#d9d9d4')
const shopFrame = new Color('#3c4146')
const frameColour = new Color('#5e3a30')

interface Wall { job: FacadeJob; plan: FacadePlan; finish: Finish; portals: Portal[]; row: ShopRow | undefined }
interface Bay { column: Column; level: number; rect: number[]; colour: Color; skin: Layer }

/** One wall of a building: plinth, windows, doors, shopfronts, balconies and pipes */
export function addFacade(job: FacadeJob) {
  const { layers, face, bottom, top, party, side, building, style } = job
  if (top < party + 0.3) return
  const finish = pickFinish(job)
  const plan = planFacade(job)
  if (!plan) {
    const low = Math.min(groundAt(job, 0), groundAt(job, face.length)) - 1
    if (party < bottom) face.box({ builder: layers[finish.plinthSkin], min: [-0.08, low, -0.2], max: [face.length + 0.08, bottom, 0.08], colour: finish.plinth })
    addSkin({ job, skin: finish.skin, rect: [0, face.length, Math.max(bottom, party), top], colour: finish.wall, width: face.length })
    addCorners(job)
    addFittings(job)
    return
  }
  // the middle of a street wall with several shops gets one continuous front
  const front = party > bottom ? undefined : job.front
  const row = front || party > bottom || job.isPlain ? undefined : side?.shops ?? (!side?.singleShops && job.isStreet && job.shops.length > 2 && building.levels > 2 ? { levels: 1 } : undefined)
  if (row) plan.shopTop = bottom + row.levels * style.floor
  if (front) plan.shopTop = bottom + style.floor
  const wall: Wall = { job, plan, finish, row, portals: front || party > bottom ? [] : side?.portals ?? [] }
  const eaves = bottom + plan.levels * style.floor
  addSkin({ job, skin: finish.skin, rect: [0, face.length, Math.max(eaves, party), top], colour: finish.crown, width: plan.width })
  for (const column of plan.columns) for (let level = -column.below; level < plan.levels; level++) addBay({ wall, column, level })
  const gaps = findGaps(wall)
  if (front) addMeasuredFront({ job, front, plan, finish })
  else if (party < bottom) addFoot(wall)
  if (row) addShopRow({ job, row, plan, finish, gaps })
  if (row && side?.glassEntrance) addGlassEntrance({ job, entrance: side.glassEntrance, finish, top: plan.shopTop })
  for (const portal of wall.portals) addPortal({ job, portal })
  if (side?.loggia) {
    const [from, to] = loggiaRange(wall)
    addLoggia({ job, finish, from, to, first: side.loggia.levels[0], end: side.loggia.levels[1] + 1, columns: side.loggia.columns })
  }
  addWallMarks({ job, plan, finish })
  addCorners(job)
  if (party < bottom) for (const opening of job.openings) addPassageFrame({ job, opening, finish })
  addWallExtras({ job, plan, gaps })
  if (party < bottom) for (const porch of front ? [] : side?.porches ?? []) addPorch({ job, porch })
  if (party < bottom && !front && side?.stairPorch) addStairPorch({ job, porch: side.stairPorch })
  if (party < bottom && !job.signWall?.hasAwnings) for (const awning of side?.awnings ?? []) addAwning({ job, awning })
  addFittings(job)
  addLetters(job)
  if (party < bottom && !front) addSignStrip(job)
  if (top > party + 1) addRoofline({ job, finish, y: top + 0.35 })
}

function addBay({ wall, column, level }: { wall: Wall; column: Column; level: number }) {
  const { job, finish, plan } = wall
  const { style, party, bottom } = job
  const base = bottom + level * style.floor
  const ceiling = base + style.floor
  if (ceiling < party + 0.05 || ceiling <= plan.shopTop + 0.01) return
  const isBase = level < finish.baseLevels
  const isStairs = column.letter === 'n' && !!job.side?.stairs && level > 0
  const middle = (column.u + column.width / 2) / job.face.length
  const field = job.side?.fields?.find(({ at: [from, to], level: first }) => level >= first && middle > from && middle < to)
  const isColumn = !!job.side?.columns && column.letter !== '.'
  const colour = field ? new Color(field.colour) : isColumn ? new Color(job.side?.columns) : isStairs ? new Color(job.side?.stairs) : isBase ? finish.base : level === plan.levels - 1 ? finish.crown : finish.wall
  const { u, width } = column
  const bay: Bay = { column, level, rect: [u, u + width, Math.max(base, party), ceiling], colour, skin: isBase ? finish.baseSkin : finish.skin }
  const passage = findPassage({ job, u, width })
  if (passage && base < passage.top - 0.05) return addPassageBay({ job, bay, passage })
  const letter = pickLetter({ wall, bay, base })
  if (letter === ' ') return
  if (letter === '.') return addSkin({ job, skin: bay.skin, rect: bay.rect, colour, width })
  if (letter === 'door') return addDoorBay({ job, bay })
  if (letter === 'T') return addBayWindow({ job, finish, u, width, from: level, to: bayEnd(wall) })
  if ('BGL'.includes(letter)) return addBalconyBay({ wall, bay, letter, base })
  if (letter === 'shop') return addSingleShop({ job, bay, base })
  addWindowBay({ wall, bay, letter, base })
}

function bayEnd({ job: { side }, plan }: Wall) {
  return plan.levels - (side?.bayTop ?? 1)
}

/** What fills a bay on one level; a blank stands for a bay that another part has already filled */
function pickLetter({ wall, bay: { column, level }, base }: { wall: Wall; bay: Bay; base: number }) {
  const { job, finish, plan, portals } = wall
  const { building, side, style, face } = job
  const { u, width, letter, door, below } = column
  const isLowest = level === -below
  if (base < job.party - 0.05 || job.isPlain || side?.isPlain) return '.'
  if (side?.loggia && level >= side.loggia.levels[0] && level <= side.loggia.levels[1]) {
    const [from, to] = loggiaRange(wall)
    if (u > from - 0.1 && u + width < to + 0.1) return ' '
  }
  if (portals.some((portal) => overlaps({ column, from: face.length * portal.at - (portal.block ?? portal).width / 2, to: face.length * portal.at + (portal.block ?? portal).width / 2 }) && base < groundAt(job, face.length * portal.at) + (portal.block ?? portal).height)) return '.'
  if (side?.stairPorch && Math.abs(u + width / 2 - face.length * side.stairPorch.at) < (width + side.stairPorch.width) / 2) return '.'
  if (isLowest && door !== undefined) return 'door'
  if (side?.singleShops && isLowest && hasSingleShop({ job, column, count: plan.columns.length })) return 'shop'
  if (side) {
    if (letter === 'T') {
      const first = side.bayFrom ?? Math.max(finish.baseLevels, side.shops?.levels ?? 0, 1)
      return level === first ? 'T' : level > first && level < bayEnd(wall) ? ' ' : 'W'
    }
    if (letter === 'H') return level === 1 ? 'H' : level === 2 ? ' ' : 'W'
    if ('BGL'.includes(letter)) return level >= Math.max(side.balconyFrom ?? 1, 1) ? letter : 'W'
    return letter
  }
  const { windows, hasBlankEnds } = building.look ?? { windows: '', hasBlankEnds: false }
  if (isLowest && hasSingleShop({ job, column, count: plan.columns.length })) return 'shop'
  if ((hasBlankEnds && job.isEnd) || (windows === 'strip' && level !== 1)) return '.'
  if (building.style === 'small' && windows !== 'glazed' && job.random() < 0.45) return '.'
  if (windows === 'ribbon' || windows === 'strip') return 'R'
  if ('BGL'.includes(letter)) return level > (style.balcony === 'loggia' ? 0 : 1) ? letter : 'W'
  return letter
}

/** A mapped shop on a wall without a continuous front takes the bay it stands in */
function hasSingleShop({ job: { shops }, column: { index, width }, count }: { job: FacadeJob; column: Column; count: number }) {
  return shops.some(({ u }) => Math.min(Math.floor(u / width), count - 1) === index)
}

function overlaps({ column: { u, width }, from, to }: { column: Column; from: number; to: number }) {
  return from < u + width - 0.01 && to > u + 0.01
}

/** The recess covers whole bays */
function loggiaRange({ job: { side }, plan: { columns, width } }: Wall) {
  const count = columns.length
  const wanted = Math.round(count * (side?.loggia?.share ?? 0))
  const first = Math.floor((count - wanted) / 2)
  return [first * width, (first + wanted) * width]
}

function addWindowBay({ wall: { job, plan, finish }, bay, letter, base }: { wall: Wall; bay: Bay; letter: string; base: number }) {
  const { layers, building, style, face, side, random, accent } = job
  const { column: { u, width, index }, level, rect, colour, skin } = bay
  const middle = u + width / 2
  const isGlazed = building.look?.windows === 'glazed' && level === 0
  const isArched = !!side?.archedLevels?.includes(level) && letter === 'W'
  const isTall = letter === 'H'
  const [wide, tall] = style.window
  const isPair = letter === 'P' || (side?.pairsFrom !== undefined && level >= side.pairsFrom)
  const grow = side?.tallGround && level === 0 ? 0.35 : side?.smallTop && level === plan.levels - 1 ? -0.7 : 0
  const low = base + style.sill + (letter === 'n' ? 0.5 : 0) - (grow > 0 ? 0.25 : 0)
  const high = Math.min(base + style.sill + tall + grow + (letter === 'n' ? 0.1 : 0), base + style.floor - 0.22) + (isTall ? style.floor : 0)
  const rhythm = side ? (letter === 'n' ? 0.7 : 1) : [1, 1, 1.25, 1, 0.65][Math.min(index, plan.columns.length - 1 - index) % 5]
  const half = Math.min(wide * rhythm, width - 0.5) / 2
  const pairHalf = letter === 'P' ? Math.min((width - 1.5) / 4, 0.95) : 0.45
  const holes = isGlazed ? [[u + 0.06, u + width - 0.06, base + 0.35, base + style.floor - 0.45]]
    : letter === 'R' ? [[u + 0.04, u + width - 0.04, base + style.sill, base + style.sill + tall]]
    : letter === 'O' ? [[middle - 0.75, middle + 0.75, base + 0.95, base + 2.45]]
    : isPair ? [-1, 1].map((s) => middle + s * (pairHalf + 0.17)).map((m) => [m - pairHalf, m + pairHalf, low, high])
    : [[middle - half, middle + half, low, high]]
  const hasSurround = side ? !!side.surrounds && letter !== 'R' : building.style === 'stalinist' && level > 1 && level < plan.levels - 1 && index % 2 === 0
  addWindow({ job, rect: [rect[0], rect[1], rect[2], rect[3] + (isTall ? style.floor : 0)], holes, colour, skin, width, options: {
    shape: letter === 'O' ? 'round' : isArched ? 'arch' : undefined,
    hasSill: letter !== 'O' && !isGlazed,
    type: letter === 'n' ? 'stairwell' : letter === 'R' ? 'ribbon' : isGlazed ? 'shopfront' : undefined,
    room: letter === 'n' ? 'stairs' : isGlazed ? 'shop' : undefined,
    hasBars: !!side?.bars && level < 1 && letter !== 'n',
    surround: hasSurround && !isArched ? (side?.surroundColour ? new Color(side.surroundColour) : accent) : undefined,
  } })
  if (side?.shops?.blocks && skin === finish.baseSkin && level < finish.baseLevels && holes.length === 1) {
    const [[a, b, y0, y1]] = holes
    for (const [block, edge] of [[[u, a, base, rect[3]], 'right'], [[b, u + width, base, rect[3]], 'left'], [[a, b, y1 + 0.05, rect[3]], 'left'], [[a, b, base, y0 - 0.1], 'left']] satisfies [number[], 'left' | 'right'][]) addStoneBlocks({ builder: layers.plaster, face, rect: block, edge, colour })
  }
  if (level === 0 && 'BGL'.includes(plan.columns[index].letter) && random() < (side?.lowAcs ?? 0)) addAirConditioner({ layers, face, u: Math.min(holes[0][1] + 0.12, u + width - 0.85), y: base + style.floor - 0.85, seed: random() })
  if (side?.fins && level > 0) addFins({ job, from: holes[0][0], to: holes.at(-1)?.[1] ?? u + width, low: base - (style.floor - style.sill - tall) + 0.1, high: low - 0.1 })
  const last = holes[0]
  if (building.levels > 4 && level > 0 && holes.length === 1 && random() < (side?.acs ?? 0.1)) {
    const at = letter === 'R' ? last[0] + 0.3 : last[1] + 0.1
    const y = letter === 'R' ? low - 0.65 : low + 0.1
    if (letter !== 'R' && at + 0.8 >= u + width + 0.3) return
    const seed = random()
    addAirConditioner({ layers, face, u: at, y, seed })
    addUnitDirt({ job, u: at, y, seed })
    // neighbours hang theirs one above the other
    if (seed > 0.8 && letter !== 'R') addAirConditioner({ layers, face, u: at, y: y + 0.75, seed: 1 - seed })
  }
}

/** Upright ribs between the windows of two levels */
function addFins({ job: { face, layers: { plaster: builder }, accent }, from, to, low, high }: { job: FacadeJob; from: number; to: number; low: number; high: number }) {
  const count = Math.round((to - from) / 0.42)
  for (let i = 0; i <= count; i++) {
    const u = from + ((to - from) * i) / count
    face.box({ builder, min: [u - 0.07, low, 0], max: [u + 0.07, high, 0.13], colour: accent })
  }
}

function addBalconyBay({ wall: { job, plan }, bay, letter, base }: { wall: Wall; bay: Bay; letter: string; base: number }) {
  const { building, style, side } = job
  const { column: { index, u, width }, rect, colour, skin } = bay
  const middle = u + width / 2
  const room = width / 2 - (plan.marks[index] || plan.marks[index + 1] ? 0.45 : 0.02)
  const isBand = building.look?.balconies === 'bands'
  const isWide = letter === 'G' || isBand
  const opening = Math.min(style.window[0] + (isWide ? 0.7 : 0), width - 0.6) / 2
  const jamb = building.look?.recess ? new Color(building.look.recess) : undefined
  addWindow({ job, rect, holes: [[middle - opening, middle + opening, base + 0.05, base + Math.min(style.sill + style.window[1], style.floor - 0.25)]], colour, skin, width, options: { jamb } })
  const share = side?.glazed ?? (letter === 'G' ? 1 : letter === 'L' ? 0.7 : 0.45)
  addBalcony({ job, u: middle, y: base, half: isWide ? room : Math.min(width * 0.47, 1.45, room), share, hasBalusters: letter === 'B' && !side?.balcony && !building.look?.balcony && style.balcony === 'balustrade' })
}

/** The hole of a door reaches below its level where the ground is low */
function addDoorBay({ job, bay }: { job: FacadeJob; bay: Bay }) {
  const { style, building } = job
  const { column, rect: [u0, u1, y0, y1], colour, skin } = bay
  const hole = doorHole({ job, column })
  const [a, b, low, high] = hole
  // on a slope the whole door may stand below this level, in the foot of the wall
  if (high < y0 + 0.1) addSkin({ job, skin, rect: [u0, u1, y0, y1], colour, width: column.width })
  else addWindow({ job, rect: [u0, u1, y0, y1], holes: [[a, b, Math.max(low, y0), Math.min(high, y1 - 0.1)]], colour, skin, width: column.width, options: { isEmpty: true } })
  if (building.height < style.floor * 0.8) return
  addDoor({ job, rect: hole, ground: column.ground })
}

function doorHole({ job: { style, bottom }, column: { u, width, door = 0, ground, below } }: { job: FacadeJob; column: Column }) {
  const half = Math.min(0.75, width / 2 - 0.2)
  const centre = Math.min(Math.max(door, u + half + 0.15), u + width - half - 0.15)
  const base = bottom - below * style.floor
  const low = Math.min(ground + 0.16, base + 0.2)
  return [centre - half, centre + half, low, Math.min(low + 2.5, base + style.floor - 0.25)]
}

function shopHole({ job: { bottom, style }, column: { u, width, ground, below } }: { job: FacadeJob; column: Column }) {
  const half = Math.min(1.3, width / 2 - 0.25)
  const base = bottom - below * style.floor
  const low = Math.min(ground + 0.16, base + 0.2)
  return [u + width / 2 - half, u + width / 2 + half, low, Math.min(low + 2.8, base + style.floor - 0.6)]
}

/** One shop on its own: door, window and sign in a single bay */
function addSingleShop({ job, bay }: { job: FacadeJob; bay: Bay; base: number }) {
  const { layers, face, signs, shops } = job
  const { column, rect, colour, skin } = bay
  const { u, width, ground } = column
  const [u0, u1, low, high] = shopHole({ job, column })
  addWindow({ job, rect, holes: [[u0, u1, Math.max(low, rect[2]), high]], colour, skin, width, options: { isEmpty: high < rect[2], type: 'shopfront', room: 'shop' } })
  if (high >= rect[2]) job.signWall?.fronts.push({ u0, u1, low, high, isDoor: true, glass: -0.15 })
  const doorEdge = u0 + 1
  face.box({ builder: layers.metal, min: [doorEdge, low, -0.18], max: [u1, low + 0.45, -0.08], colour: shopFrame })
  face.box({ builder: layers.metal, min: [u0, low, -0.17], max: [doorEdge, high, -0.165], colour: shopFrame })
  face.box({ builder: layers.metal, min: [doorEdge - 0.04, low, -0.18], max: [doorEdge + 0.04, high, -0.1], colour: shopFrame })
  face.box({ builder: layers.metal, min: [doorEdge - 0.16, low + 0.8, -0.14], max: [doorEdge - 0.12, low + 1.4, -0.08], colour: acColour })
  face.box({ builder: layers.plaster, min: [u0 - 0.2, ground - 0.6, 0], max: [doorEdge + 0.3, low, 0.9], colour: acColour })
  const place = signs.get(shops.find((shop) => shop.u >= u && shop.u <= u + width)?.name ?? '')
  if (!place) return
  const half = width * 0.49
  const middle = (u0 + u1) / 2
  const [y0, y1] = [high + 0.08, high + 0.08 + (half * 2) / 7]
  face.box({ builder: layers.metal, min: [middle - half, y0, 0], max: [middle + half, y1, 0.14], colour: shopFrame })
  face.panel({ builder: layers.sign, rect: [middle - half, middle + half, y0, y1], d: 0.146, uv: place, colour: acColour })
}

/** What is left of a bay beside and above a way through the building */
function addPassageBay({ job, bay, passage }: { job: FacadeJob; bay: Bay; passage: Opening }) {
  const { column: { u, width }, rect: [, , y0, y1], skin, colour } = bay
  const [u0, u1] = [Math.max(passage.u0, u), Math.min(passage.u1, u + width)]
  for (const [from, to] of [[u, u0], [u1, u + width]]) addSkin({ job, skin, rect: [from, to, y0, y1], colour, width })
  if (passage.top < y1) addSkin({ job, skin, rect: [u0, u1, passage.top, y1], colour, width })
}

/** Holes that reach the ground, as u0, u1 and top */
function findGaps({ job, portals, plan }: Wall) {
  const { face, openings } = job
  const built = portals.filter(({ kind }) => kind !== 'canopy').map(({ at, block, ...own }) => ({ at, ...(block ?? own) })).map(({ at, width, height }) => [face.length * at - width / 2, face.length * at + width / 2, groundAt(job, face.length * at) + height])
  const shafts = job.side?.shafts ? plan.columns.filter(({ door }) => door !== undefined).map(({ u, width }) => [u + width + 0.3, u + width + 2.6, job.top]) : []
  const entrance = job.side?.glassEntrance
  const glazed = entrance ? [[face.length * entrance.at - entrance.width / 2 - 0.15, face.length * entrance.at + entrance.width / 2 + 0.15, plan.shopTop]] : []
  return [...openings.map(({ u0, u1, top }) => [u0, u1, top]), ...built, ...shafts, ...glazed].sort((a, b) => a[0] - b[0])
}

/** Coloured corner panels of prefabricated cabins */
function addCorners({ layers, building, face, bottom, top }: FacadeJob) {
  if (building.style !== 'small' || !building.look?.recess || face.length < 1.5) return
  const colour = new Color(building.look.recess)
  for (const [from, to] of [[-0.03, 0.4], [face.length - 0.4, face.length + 0.03]]) face.box({ builder: layers.metal, min: [from, bottom, 0], max: [to, top - 0.1, 0.03], colour })
}

/** Name of the function above an entrance */
function addLetters(job: FacadeJob) {
  const { side, signs, face, layers, bottom, style } = job
  const place = signs.get(side?.letters?.text ?? '')
  if (!side?.letters || !place) return
  const [u, y] = [face.length * side.letters.at, bottom + side.letters.level * style.floor - 0.45]
  face.box({ builder: layers.metal, min: [u - 3.6, y - 0.05, 0], max: [u + 3.6, y + 1.07, 0.1], colour: frameColour })
  face.panel({ builder: layers.sign, rect: [u - 3.5, u + 3.5, y, y + 1], d: 0.105, uv: place, colour: acColour })
}

/** Separate white letters standing on a thin strip that runs along the wall */
function addSignStrip(job: FacadeJob) {
  const { side, signs, face, layers, bottom } = job
  if (!side?.signStrip) return
  const { at, colour, texts } = side.signStrip
  const y = bottom + at
  const strip = new Color(colour)
  face.box({ builder: layers.metal, min: [0, y - 0.09, 0], max: [face.length, y + 0.09, 0.1], colour: strip })
  // the shop signs bring their own letters
  if (job.signWall) return
  texts.forEach((text, i) => {
    const place = signs.get(text)
    if (!place) throw new Error(`No sign for ${text}`)
    const u = (face.length * (i + 0.5)) / texts.length
    // the cell holds nothing but the letters; a few copies one behind the other give them their thickness
    for (const d of [0.11, 0.125, 0.14, 0.155, 0.17]) face.panel({ builder: layers.sign, rect: [u - 2.4, u + 2.4, y - 0.343, y + 0.343], d, uv: place, colour: acColour })
  })
}

/** Plinth with a level top edge, and the wall between it and the lowest windows */
function addFoot(wall: Wall) {
  const { job, plan, finish, row } = wall
  if (row) return fillShopGaps(wall)
  const doors = plan.columns.filter(({ door }) => door !== undefined).map((column) => doorHole({ job, column }))
  const shops = job.side && !job.side.singleShops ? [] : plan.columns.filter((column) => column.door === undefined && hasSingleShop({ job, column, count: plan.columns.length })).map((column) => shopHole({ job, column }))
  const holes = [...job.openings.map(({ u0, u1, top }) => [u0, u1, -Infinity, top]), ...doors, ...shops].sort((a, b) => a[0] - b[0])
  const [skin, colour] = finish.baseLevels > 0 ? [finish.baseSkin, finish.base] : [finish.skin, finish.wall]
  for (const { from, to, lowest, crown, below } of plan.feet) {
    const eaves = job.bottom - below * job.style.floor
    let at = from
    for (const [u0, u1, y0, y1] of [...holes, [to, to, 0, 0]]) {
      if (u1 < at || u0 > to || (u1 === at && u0 < at)) continue
      const [a, b] = [Math.max(u0, from), Math.min(u1, to)]
      addPlinth({ job, finish, rect: [at, a, lowest - 1, crown] })
      addSkin({ job, skin, rect: [at, a, crown, eaves], colour, width: plan.width })
      if (Number.isFinite(y0)) addPlinth({ job, finish, rect: [a, b, lowest - 1, Math.min(y0, crown)] })
      addSkin({ job, skin, rect: [a, b, Math.max(y1, crown), eaves], colour, width: plan.width })
      at = Math.max(at, b)
    }
  }
}

function addPlinth({ job: { layers, face }, finish, rect: [u0, u1, y0, y1] }: { job: FacadeJob; finish: Finish; rect: number[] }) {
  if (u1 - u0 < 0.005 || y1 - y0 < 0.005) return
  const [a, b] = [u0 < 0.01 ? -0.08 : u0, u1 > face.length - 0.01 ? face.length + 0.08 : u1]
  face.box({ builder: layers[finish.plinthSkin], min: [a, y0, -0.2], max: [b, y1, 0.08], colour: finish.plinth })
}

/** Wall above the ways through and behind the portals that interrupt a shop front */
function fillShopGaps({ job, plan, finish, portals }: Wall) {
  const { face, openings } = job
  const holes = [
    ...openings.map(({ u0, u1, top }) => [u0, u1, top]),
    ...portals.filter(({ kind }) => kind !== 'canopy').map(({ at, width }) => [face.length * at - width / 2, face.length * at + width / 2, groundAt(job, face.length * at) - 1]),
  ]
  for (const [u0, u1, low] of holes) addSkin({ job, skin: finish.baseSkin, rect: [u0, u1, low, plan.shopTop], colour: finish.base, width: plan.width })
}
