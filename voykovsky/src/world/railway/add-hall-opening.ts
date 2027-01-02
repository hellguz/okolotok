import { Color } from 'three/webgpu'
import type { Point2 } from '../area'
import { scatter } from '../scatter'
import type { Point3, Spot } from '../street/spot'
import type { StreetParts } from '../street/street-parts'
import type { HallPaints } from './add-hall'
import { findHallArch } from './find-hall-arch'
import type { HallOpening } from './railway'

const [recess, frameDeep, bar] = [0.3, 0.07, 0.065]
const band = { inner: 0.1, outer: 0.42, deep: 0.085 }
const lampGlass = new Color('#6b6253')
/** Number of the room behind the glass in add-window-unit: an office */
const room = 3

interface Job { parts: StreetParts; spot: Spot; opening: HallOpening; course: number; paints: HallPaints }

/** Window, door or blind field in an arch, with its white archivolt and the keystone up to the string course */
export function addHallOpening(job: Job) {
  const { opening } = job
  const { kind, lantern } = opening
  const inner = splayed(opening)
  addReveal({ ...job, inner })
  if (kind !== 'niche') addArchivolt(job)
  if (kind === 'window' || kind === 'door') addGlass({ ...job, opening: inner })
  if (kind === 'blind' || kind === 'steel-door' || kind === 'niche') addBlind({ ...job, opening: inner })
  if (kind === 'steel-door') addSteelDoor(job)
  if (kind === 'window') addSill(job)
  if (lantern) addLantern(job)
}

/** The hole at the depth of the window, where slanting reveals leave it smaller */
function splayed(opening: HallOpening): HallOpening {
  const { width, rise, splay = 0 } = opening
  return { ...opening, width: width - splay * 2, rise: rise - Math.min(splay * 0.55, rise * 0.4) }
}

function outlineOf(opening: HallOpening): Point2[] {
  const arch = findHallArch({ opening, grow: 0 })
  const [left, right] = [arch[0][0], arch[arch.length - 1][0]]
  return [[left, opening.sill], [right, opening.sill], ...[...arch].reverse()]
}

function addReveal({ spot, opening, inner, paints }: Job & { inner: HallOpening }) {
  const [outline, back] = [opening, inner].map(outlineOf)
  outline.forEach((from, i) => {
    const next = (i + 1) % outline.length
    spot.quad({ material: 'paintedPlaster', corners: [[...from, 0], [...outline[next], 0], [...back[next], -recess], [...back[i], -recess]], colour: opening.kind === 'niche' ? paints.wall : i === 0 ? paints.sill : paints.reveal })
  })
}

function addArchivolt({ spot, opening, course, paints }: Job) {
  const { at, spring, rise } = opening
  if (rise) {
    const [inner, outer] = [band.inner, band.outer].map((grow) => [...findHallArch({ opening, grow })])
    for (let k = 1; k < inner.length; k++) {
      const [a, b, c, d] = [inner[k - 1], inner[k], outer[k], outer[k - 1]]
      spot.quad({ material: 'paintedPlaster', corners: [[...a, band.deep], [...b, band.deep], [...c, band.deep], [...d, band.deep]], colour: paints.trim })
      spot.quad({ material: 'paintedPlaster', corners: [[...d, band.deep], [...c, band.deep], [...c, 0], [...d, 0]], colour: paints.trim })
      spot.quad({ material: 'paintedPlaster', corners: [[...a, 0], [...b, 0], [...b, band.deep], [...a, band.deep]], colour: paints.trim })
    }
    // the band ends in a small foot on both sides
    for (const side of [-1, 1]) {
      const edges = [band.inner - 0.02, band.outer + 0.03].map((grow) => at + side * (opening.width / 2 + grow)).sort((a, b) => a - b)
      spot.box({ material: 'paintedPlaster', min: [edges[0], spring - 0.5, 0], max: [edges[1], spring, band.deep + 0.01], colour: paints.trim })
    }
  }
  const [low, high] = [spring + rise + (rise ? band.inner - 0.05 : 0.1), course]
  if (high - low > 0.1) spot.slab({ material: 'paintedPlaster', outline: [[at - 0.13, low], [at + 0.13, low], [at + 0.2, high], [at - 0.2, high]], from: 0, to: 0.13, colour: paints.trim })
}

/** Panes with a room behind them and white bars: a transom where the arch starts and posts under it */
function addGlass({ parts, spot, opening, paints }: Job) {
  const { at, width, sill, spring, rise, kind } = opening
  const seed = scatter(at * 7.3 + width, sill + spring)
  const data = new Color(width, spring + rise - sill, room + 0.02 + seed * 0.96)
  const left = at - width / 2
  const glass = parts.at({ material: 'glass', x: spot.origin.x, z: spot.origin.z })
  const flat = (points: Point2[]) => glass.triangle(spot.point([...points[0], -recess]), spot.point([...points[1], -recess]), spot.point([...points[2], -recess]), data, points.flatMap(([u, y]) => [u - left, y - sill]))
  const arch = findHallArch({ opening, grow: 0 })
  const isGlazed = kind === 'window'
  const foot = isGlazed ? sill : spring - 0.1
  flat([[left, foot], [left + width, foot], [left + width, spring]])
  flat([[left, foot], [left + width, spring], [left, spring]])
  for (let k = 1; k < arch.length; k++) flat([[at, spring], arch[k], arch[k - 1]])
  const [back, front] = [-recess, -recess + frameDeep]
  const inner = findHallArch({ opening: { ...opening, width: width - bar * 2, rise: Math.max(rise - bar, 0) }, grow: 0 })
  for (let k = 1; k < arch.length; k++) spot.quad({ material: 'metal', corners: [[...inner[k - 1], front], [...inner[k], front], [...arch[k], front], [...arch[k - 1], front]], colour: paints.frame })
  const box = (u: Point2, y: Point2) => spot.box({ material: 'metal', min: [u[0], y[0], back], max: [u[1], y[1], front], colour: paints.frame })
  for (const u of [left, left + width - bar]) box([u, u + bar], [sill, spring])
  box([left, left + width], [spring - 0.05, spring + 0.05])
  if (rise > 0.35 && width > 1) box([at - 0.03, at + 0.03], [spring, spring + rise - bar / 2])
  if (!isGlazed) return addDoorLeaves({ spot, opening, paints })
  box([left, left + width], [sill, sill + bar])
  const count = Math.max(Math.round(width / 0.6), 1)
  for (let i = 1; i < count; i++) box([left + (width * i) / count - 0.045, left + (width * i) / count + 0.045], [sill, spring])
}

/** Two wooden leaves with small panes above and panels below */
function addDoorLeaves({ spot, opening: { at, width, sill, spring }, paints }: { spot: Spot; opening: HallOpening; paints: HallPaints }) {
  const top = spring - 0.05
  for (const side of [-1, 1]) {
    const [a, b] = [at + side * 0.01, at + side * (width / 2 - bar)].sort((p, q) => p - q)
    spot.box({ material: 'metal', min: [a, sill, -recess], max: [b, top, -recess + 0.05], colour: paints.door })
    spot.box({ material: 'metal', min: [a + 0.1, sill + 0.15, -recess], max: [b - 0.1, sill + 0.85, -recess + 0.065], colour: paints.door })
    for (const [low, high] of [[1.05, 1.5], [1.56, top - sill - 0.12]]) spot.box({ material: 'darkGlass', min: [a + 0.1, sill + low, -recess], max: [b - 0.1, sill + high, -recess + 0.053], colour: paints.edge })
    spot.box({ material: 'metal', min: [at + side * 0.07 - 0.012, sill + 0.95, -recess], max: [at + side * 0.07 + 0.012, sill + 1.25, -recess + 0.11], colour: paints.frame })
  }
}

function addBlind({ spot, opening, paints }: Job) {
  const { at } = opening
  const outline = outlineOf(opening)
  outline.forEach((from, i) => {
    const to = outline[(i + 1) % outline.length]
    const corner: Point3 = [at, opening.spring, -0.13]
    spot.quad({ material: 'paintedPlaster', corners: [corner, [...from, -0.13], [...to, -0.13], [...to, -0.13]], uv: [at, opening.spring, from[0], from[1]], colour: opening.kind === 'niche' ? paints.trim : paints.wall })
  })
}

function addSteelDoor({ spot, opening: { at, width, sill }, paints }: Job) {
  spot.box({ material: 'paintedPlaster', min: [at - width / 2, sill - 0.1, -0.14], max: [at + width / 2, sill + 0.03, 0.09], colour: paints.sill })
  spot.box({ material: 'metal', min: [at - 0.53, sill + 0.004, -0.14], max: [at + 0.53, sill + 2.25, -0.09], colour: paints.edge })
  spot.box({ material: 'metal', min: [at - 0.47, sill + 0.02, -0.14], max: [at + 0.47, sill + 2.19, -0.07], colour: paints.steel })
  spot.box({ material: 'metal', min: [at - 0.4, sill + 1, -0.07], max: [at - 0.27, sill + 1.03, -0.02], colour: paints.edge })
}

function addSill({ spot, opening: { at, width, sill }, paints }: Job) {
  spot.box({ material: 'paintedPlaster', min: [at - width / 2 - 0.12, sill - 0.12, 0], max: [at + width / 2 + 0.12, sill + 0.012, 0.16], colour: paints.sill })
  spot.box({ material: 'paintedPlaster', min: [at - width / 2 - 0.04, sill - 0.3, 0], max: [at + width / 2 + 0.04, sill - 0.12, 0.11], colour: paints.trim })
}

/** Small black lantern on a bent arm over an arch */
function addLantern({ spot, opening: { at, spring, rise }, paints }: Job) {
  const y = spring + rise + 0.12
  spot.tube({ material: 'metal', path: [[at, y - 0.1, 0.12], [at, y + 0.1, 0.24], [at, y + 0.2, 0.32], [at, y + 0.12, 0.34]], radii: [0.016, 0.016, 0.016, 0.016], sides: 6, colour: paints.pipe })
  const [foot, top] = [y - 0.2, y + 0.06]
  const ring = (radius: number, height: number) => Array.from({ length: 6 }, (_, k): Point3 => [at + Math.sin((k / 6) * Math.PI * 2) * radius, height, 0.34 + Math.cos((k / 6) * Math.PI * 2) * radius])
  const [low, high] = [ring(0.06, foot), ring(0.11, top)]
  low.forEach((corner, k) => {
    const next = (k + 1) % 6
    spot.quad({ material: 'glow', corners: [corner, low[next], high[next], high[k]], colour: lampGlass })
    spot.tube({ material: 'metal', path: [corner, high[k]], radii: [0.009, 0.009], sides: 4, colour: paints.pipe })
  })
  spot.turned({ material: 'metal', at: [at, 0.34], profile: [[top, 0.13], [top + 0.1, 0.04], [top + 0.14, 0]], sides: 6, colour: paints.pipe })
  spot.turned({ material: 'metal', at: [at, 0.34], profile: [[foot - 0.03, 0.03], [foot, 0.07], [foot + 0.005, 0]], sides: 6, colour: paints.pipe })
}
