import { Color, Vector3 } from 'three/webgpu'
import type { SignWall } from '../world/sign-wall'
import { scatter } from '../world/scatter'
import { addRows } from './add-rows'
import { addShopAwning } from './add-shop-awning'
import { addSignLight } from './add-sign-light'
import type { SignPlace } from './place-sign'
import { Plane } from './plane'
import type { WallSign } from './sign-data'
import type { SignKit } from './sign-kit'

const white = new Color('#eceae4')
const rail = new Color('#8b8982')
const steel = new Color('#8f9294')
const dark = new Color('#33363a')
const pale = new Color('#f3efe6')

export interface SignJob { kit: SignKit; sign: WallSign; wall: SignWall; place: SignPlace; plane: Plane; seed: number; glow: number }

/** One sign on a wall, built the way its kind is built */
export function addWallSign({ kit, sign, wall, place, seed }: { kit: SignKit; sign: WallSign; wall: SignWall; place: SignPlace; seed: number }) {
  const { face, lean } = wall
  const { u, y, d } = place
  const up = lean ? face.out.clone().multiplyScalar(lean[3] - lean[1]).add(new Vector3(0, lean[2] - lean[0], 0)).normalize() : undefined
  const job: SignJob = { kit, sign, wall, place, seed, glow: sign.glow ?? 0, plane: new Plane({ origin: face.point(u, y, d), right: face.right, up }) }
  if (sign.make === 'awning') addShopAwning(job)
  else if (sign.make === 'blade') addBlade(job)
  else if (sign.make === 'glass' || sign.make === 'film') addFilm(job)
  else if (sign.make === 'roof') addRoofFrame(job)
  else if (sign.make === 'letters' || sign.make === 'channel') addRaisedLetters(job)
  else addBoard(job)
}

/** Letters one by one on the wall, on a rail or on a thin sheet */
function addRaisedLetters({ kit, sign, wall, place: { w, h, u, y }, plane, seed, glow }: SignJob) {
  const { lines = [], back, side, outline, make } = sign
  const inks = lines.flatMap((runs) => runs.map(([, colour]) => colour))
  const hasSheet = make === 'channel' && back !== undefined && !inks.includes(back)
  // dark letters would vanish on a dark strip
  const isLost = !hasSheet && !outline && wall.bandColour !== undefined && inks.some((ink) => Math.abs(brightness(new Color(ink)) - brightness(wall.bandColour ?? pale)) < 0.12)
  const deep = sign.deep ?? (make === 'channel' ? 0.06 + scatter(seed, 1) * 0.04 : 0.04)
  const standOff = hasSheet ? 0.045 : 0.035
  if (hasSheet) kit.body.box({ plane, min: [-w / 2, -h / 2, 0], max: [w / 2, h / 2, 0.03], coat: { colour: new Color(back) }, hasBack: false })
  const wide = addRows({ kit, plane, lines, size: [hasSheet ? w - 0.2 : w, hasSheet ? h : h * 1.35], look: { d: standOff, glow, outline, ink: isLost ? pale : undefined, raised: { deep, side } } })
  if (!hasSheet && make === 'channel') {
    const row = (h * 1.35) / lines.length
    lines.forEach((_, i) => {
      const middle = h * 0.675 - row * (i + 0.5)
      for (const shift of [-0.17, 0.17]) kit.body.box({ plane, min: [-wide / 2 + 0.04, middle + shift * row - 0.015, 0], max: [wide / 2 - 0.04, middle + shift * row + 0.015, standOff], coat: { colour: wall.bandColour ?? rail, surface: 'metal' }, hasBack: false })
    })
  }
  if (glow > 0.15) addSignLight({ kit, wall, u, y, w: wide, h, colour: isLost ? pale : pickLight(inks), glow })
}

const depths: Record<string, number> = { fascia: 0.07, box: 0.16, panel: 0.025, plate: 0.018, wood: 0.05 }

/** Everything with a back: light boxes, sheets with raised letters, printed sheets, boards of wood and small plates */
function addBoard({ kit, sign, wall, place: { w, h, u, y }, plane, seed, glow }: SignJob) {
  const { make, lines = [], back = '#f1eee6' } = sign
  const depth = depths[make]
  const colour = new Color(back)
  const isBox = make === 'box'
  if (make === 'wood') {
    const planks = Math.max(Math.round(h / 0.17), 2)
    for (let i = 0; i < planks; i++) kit.body.box({ plane, min: [-w / 2, -h / 2 + (h * i) / planks + 0.004, 0], max: [w / 2, -h / 2 + (h * (i + 1)) / planks - 0.004, depth - scatter(seed, i) * 0.01], coat: { colour: colour.clone().multiplyScalar(0.82 + scatter(seed, i + 9) * 0.3) }, hasBack: false })
  } else kit.body.box({ plane, min: [-w / 2, -h / 2, 0], max: [w / 2, h / 2, depth], coat: { colour, surface: isBox ? 'smooth' : 'paint', glow: isBox ? glow * 0.6 : 0 }, hasBack: false })
  if (isBox || make === 'fascia' || make === 'wood') addEdge({ kit, plane, w, h, depth, colour: make === 'wood' ? colour.clone().multiplyScalar(0.6) : scatter(seed, 3) < 0.5 ? steel : dark })
  const isRaised = make === 'fascia' || make === 'wood'
  addRows({ kit, plane, lines, size: [w * (make === 'plate' ? 0.9 : 0.88), h * (lines.length > 1 ? 0.96 : 1)], look: { d: depth + 0.004, glow: make === 'plate' ? glow * 0.4 : glow, outline: sign.outline, raised: isRaised ? { deep: 0.022, side: sign.side } : undefined } })
  if (glow > 0.15 && make !== 'plate') addSignLight({ kit, wall, u, y, w, h, colour: isBox ? colour : pickLight(lines.flatMap((runs) => runs.map(([, ink]) => ink))), glow: glow * (isBox ? 1 : 0.7) })
}

/** Slim profile around a board */
function addEdge({ kit, plane, w, h, depth, colour }: { kit: SignKit; plane: Plane; w: number; h: number; depth: number; colour: Color }) {
  const [x, y, thin, front] = [w / 2, h / 2, 0.022, depth + 0.008]
  const coat = { colour, surface: 'metal' as const }
  for (const [x0, y0, x1, y1] of [[-x - thin, -y - thin, x + thin, -y], [-x - thin, y, x + thin, y + thin], [-x - thin, -y, -x, y], [x, -y, x + thin, y]]) kit.body.box({ plane, min: [x0, y0, 0], max: [x1, y1, front], coat, hasBack: false })
}

/** Small box on brackets across the pavement, readable from both sides */
function addBlade({ kit, sign, wall, place: { w, h, u, y }, plane, glow }: SignJob) {
  const { lines = [], back = '#eef2f4', shape } = sign
  const colour = new Color(back)
  const start = 0.14
  for (const lift of [-0.3, 0.3]) kit.body.box({ plane, min: [-0.015, lift * h - 0.015, 0], max: [0.015, lift * h + 0.015, start + (shape === 'round' ? w * 0.2 : 0.02)], coat: { colour: steel, surface: 'metal' }, hasBack: false })
  kit.body.box({ plane, min: [-0.05, -h * 0.38, 0], max: [0.05, h * 0.38, 0.012], coat: { colour: steel, surface: 'metal' }, hasBack: false })
  const sides = [90, -90].map((degrees) => plane.turned({ degrees, d: start + w / 2 }))
  const coat = { colour, surface: 'smooth' as const, glow: glow * 0.6 }
  if (shape === 'round') addDisc({ kit, plane: sides[0], radius: Math.min(w, h) / 2, coat })
  else {
    kit.body.box({ plane: sides[0], min: [-w / 2, -h / 2, -0.055], max: [w / 2, h / 2, 0.055], coat })
    kit.body.quad(sides[1].corners([-w / 2, -h / 2, w / 2, h / 2], 0.056), coat)
    for (const side of sides) addEdge({ kit, plane: side, w, h, depth: 0.052, colour: steel })
  }
  for (const side of sides) addRows({ kit, plane: side, lines, size: [w * (shape === 'round' ? 0.72 : 0.86), h * (shape === 'round' ? 0.6 : 0.9)], look: { d: 0.062, glow } })
  if (glow > 0.15) addSignLight({ kit, wall, u, y, w: 0.5, h, colour, glow: glow * 0.5 })
}

const roundness = 28

function addDisc({ kit, plane, radius, coat }: { kit: SignKit; plane: Plane; radius: number; coat: { colour: Color; surface: 'smooth'; glow: number } }) {
  const ring = Array.from({ length: roundness }, (_, i) => (i / roundness) * Math.PI * 2).map((turn) => [Math.cos(turn) * radius, Math.sin(turn) * radius])
  ring.forEach(([x0, y0], i) => {
    const [x1, y1] = ring[(i + 1) % roundness]
    kit.body.triangle([plane.point(0, 0, 0.055), plane.point(x0, y0, 0.055), plane.point(x1, y1, 0.055)], coat)
    kit.body.triangle([plane.point(0, 0, -0.055), plane.point(x1, y1, -0.055), plane.point(x0, y0, -0.055)], coat)
    kit.body.quad([plane.point(x0, y0, -0.055), plane.point(x1, y1, -0.055), plane.point(x1, y1, 0.055), plane.point(x0, y0, 0.055)], { colour: steel, surface: 'metal' })
  })
}

/** Coloured film or bare letters stuck on the pane */
function addFilm({ kit, sign: { back, lines = [] }, place: { w, h }, plane, glow }: SignJob) {
  if (back) {
    const colour = new Color(back)
    kit.flat.quad({ corners: plane.corners([-w / 2, -h / 2, w / 2, h / 2], 0), uv: kit.atlas.solid, colour, top: colour.clone().lerp(white, 0.35), glow: 0 })
    // a paler wave through the picture
    const wave = colour.clone().lerp(white, 0.6)
    for (let i = 0; i < 12; i++) {
      const [x0, x1] = [i, i + 1].map((k) => -w / 2 + (w * k) / 12)
      const [y0, y1] = [i, i + 1].map((k) => Math.sin(k * 0.55) * h * 0.14)
      kit.flat.quad({ corners: [plane.point(x0, y0 - h * 0.09, 0), plane.point(x1, y1 - h * 0.09, 0), plane.point(x1, y1 + h * 0.05, 0), plane.point(x0, y0 + h * 0.05, 0)], uv: kit.atlas.solid, colour: wave, glow: 0 })
    }
  }
  if (lines.length) addRows({ kit, plane, lines, size: [w * 0.94, h], look: { d: 0.003, glow } })
}

/** Steel lattice on the roof edge that carried letters */
function addRoofFrame({ kit, sign: { lines = [] }, place: { w, h }, plane, glow }: SignJob) {
  const coat = { colour: steel, surface: 'metal' as const }
  const foot = -h / 2 - 0.9
  const count = Math.max(Math.round(w / 1.5), 2)
  for (let i = 0; i <= count; i++) {
    const x = -w / 2 + (w * i) / count
    kit.body.bar({ path: [plane.point(x, foot, 0), plane.point(x, h / 2, 0)], radius: 0.03, coat })
    kit.body.bar({ path: [plane.point(x, foot, -1.1), plane.point(x, h / 2 - 0.2, -0.02)], radius: 0.025, coat })
    if (i) kit.body.bar({ path: [plane.point(x - w / count, -h / 2, 0), plane.point(x, h / 2, 0)], radius: 0.018, coat })
  }
  for (const y of [-h / 2, 0, h / 2]) kit.body.bar({ path: [plane.point(-w / 2, y, 0.03), plane.point(w / 2, y, 0.03)], radius: 0.028, coat })
  if (lines.length) addRows({ kit, plane, lines, size: [w, h * 1.4], look: { d: 0.08, glow, raised: { deep: 0.16 } } })
}

function brightness({ r, g, b }: Color) {
  return Math.sqrt(r * 0.21 + g * 0.72 + b * 0.07)
}

/** The brightest ink decides which light falls on the wall */
function pickLight(inks: string[]) {
  return inks.map((ink) => new Color(ink)).sort((a, b) => brightness(b) - brightness(a)).at(0) ?? white
}
