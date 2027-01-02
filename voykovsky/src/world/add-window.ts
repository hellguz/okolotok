import { Color } from 'three/webgpu'
import { addArchHead } from './add-arch-head'
import { addArchCorners } from './add-arch-corners'
import { addLattice } from './add-lattice'
import { addWindowUnit, type RoomKind } from './add-window-unit'
import { addReveal } from './add-reveal'
import { addSkin } from './add-skin'
import type { FacadeJob, Layer } from './facade-job'
import { findTrade } from './find-trade'
import { pickWindowAge } from './pick-window-age'
import { pickWindowSeed } from './pick-window-seed'
import type { WindowAge, WindowType } from './plan-window'
import { scatter } from './scatter'
import { addSillDirt } from './weathering/add-sill-dirt'

const sillColour = new Color('#d9d9d4')
const archFrame = new Color('#dcdcd8')
const barColour = new Color('#4b4540')
/** Thickness of the wall in front of the room and place of the glass in it */
const depth = 0.2
const glassDepth = -0.15

export interface WindowOptions { shape?: 'arch' | 'round'; hasSill?: boolean; hasBars?: boolean; surround?: Color; sill?: Color; jamb?: Color; isEmpty?: boolean; type?: WindowType; age?: WindowAge; arch?: Color; rise?: number; room?: RoomKind; cells?: number[][] }

/** Piece of wall with one or more holes side by side, each u0, u1, y0, y1, with reveals, glass and sills */
export function addWindow({ job, rect: [u0, u1, y0, y1], holes, colour, skin, width, options = {} }: { job: FacadeJob; rect: number[]; holes: number[][]; colour: Color; skin: Layer; width: number; options?: WindowOptions }) {
  const { layers, face, random, accent, building } = job
  let from = u0
  for (const hole of holes) {
    const [a, b, low, high] = hole
    addSkin({ job, skin, rect: [from, a, y0, y1], colour: options.jamb ?? colour, width })
    addSkin({ job, skin, rect: [a, b, y0, low], colour, width })
    addSkin({ job, skin, rect: [a, b, high, y1], colour, width })
    const isPlated = !options.isEmpty && !options.rise
    addReveal({ job, rect: hole, depth, colour: accent, isSmall: isPlated })
    from = b
    if (options.rise) addArchHead({ job, rect: hole, rise: options.rise, back: glassDepth, skin, colour: options.arch ?? colour, reveal: accent, frame: archFrame })
    else if (options.shape) addArchCorners({ builder: layers[skin], face, u0: a, u1: b, y1: high, d: 0.002, colour: options.arch ?? colour })
    if (options.shape === 'round') addArchCorners({ builder: layers[skin], face, u0: a, u1: b, y1: low, d: 0.002, colour, flip: -1 })
    if (options.isEmpty) continue
    const chance = random()
    const type = options.type ?? 'casement'
    // all landings of one stairwell share a lamp switch and were glazed together
    const value = type === 'stairwell' ? scatter(building.id % 9973, Math.round((a + b) / 2 + face.origin.x)) : chance
    const age = options.age ? options.age : type === 'stairwell' ? (value < 0.6 ? 'wood' : 'white') : pickWindowAge({ building, dark: job.side?.darkFrames, seed: value })
    addWindowUnit({ layers, face, rect: hole, d: glassDepth, isRecessed: isPlated, type, age, cells: options.cells, room: options.room ?? (building.style === 'public' ? 'office' : 'home'), seed: options.room === 'shop' ? pickWindowSeed({ wall: job.signWall, u: (hole[0] + hole[1]) / 2, seed: value }) : value, display: options.room === 'shop' ? findTrade({ wall: job.signWall, u: (hole[0] + hole[1]) / 2 })?.display : undefined })
    if (options.hasSill) addDripSheet({ job, rect: hole, colour: options.sill ?? sillColour, skin })
    const grille = job.side?.grille
    if (options.hasBars && grille) addLattice({ job, rect: hole, kind: grille.kind, colour: new Color(grille.colour) })
    else if (options.hasBars) addBars({ job, rect: hole })
    if (options.surround) addSurround({ job, rect: hole, colour: options.surround })
  }
  addSkin({ job, skin, rect: [from, u1, y0, y1], colour: options.jamb ?? colour, width })
}

/** Bent sheet metal that leads the rain over the wall */
function addDripSheet({ job, rect: [a, b, low], colour, skin }: { job: FacadeJob; rect: number[]; colour: Color; skin: Layer }) {
  const { face, layers: { metal } } = job
  const [u0, u1] = [a - 0.03, b + 0.03]
  addSillDirt({ job, rect: [u0, u1, low - 0.06], skin })
  const [back, front, lip] = [[low + 0.015, glassDepth + 0.04], [low - 0.025, 0.055], [low - 0.06, 0.05]]
  metal.isSmall = true
  metal.quad(face.point(u0, front[0], front[1]), face.point(u1, front[0], front[1]), face.point(u1, back[0], back[1]), face.point(u0, back[0], back[1]), [0, 0, u1 - u0, 0.2], colour)
  metal.quad(face.point(u0, lip[0], lip[1]), face.point(u1, lip[0], lip[1]), face.point(u1, front[0], front[1]), face.point(u0, front[0], front[1]), [0, 0, u1 - u0, 0.04], colour)
  metal.isSmall = false
}

function addSurround({ job: { layers: { plaster: builder }, face }, rect: [u0, u1, y0, y1], colour }: { job: FacadeJob; rect: number[]; colour: Color }) {
  face.box({ builder, min: [u0 - 0.16, y0, 0], max: [u0, y1, 0.05], colour })
  face.box({ builder, min: [u1, y0, 0], max: [u1 + 0.16, y1, 0.05], colour })
  face.box({ builder, min: [u0 - 0.22, y1, 0], max: [u1 + 0.22, y1 + 0.2, 0.09], colour })
}

/** Welded grille in front of a window near the ground */
function addBars({ job: { layers: { metal: builder }, face }, rect: [u0, u1, y0, y1] }: { job: FacadeJob; rect: number[] }) {
  const count = Math.max(Math.round((u1 - u0) / 0.24), 2)
  for (let i = 0; i <= count; i++) {
    const u = u0 + ((u1 - u0) * i) / count
    face.box({ builder, min: [u - 0.012, y0, 0.05], max: [u + 0.012, y1, 0.08], colour: barColour })
  }
  for (const share of [0.02, 0.5, 0.98]) {
    const y = y0 + (y1 - y0) * share
    face.box({ builder, min: [u0, y - 0.015, 0.045], max: [u1, y + 0.015, 0.085], colour: barColour })
  }
}
