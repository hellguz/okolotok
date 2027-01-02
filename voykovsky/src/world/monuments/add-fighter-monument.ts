import { Color } from 'three/webgpu'
import type { Point3, Spot } from '../street/spot'
import { addPaintedNumber } from './add-painted-number'
import { addPatches, type Patch } from './add-patches'

/** Place along the length, height of the middle, half width and half height of a body */
type Section = [number, number, number, number]

const tan = new Color('#a88d72')
const olive = new Color('#6b5932')
const rust = new Color('#7d4131')
const belly = new Color('#bcc3bf')
const radome = new Color('#48545f')
const steel = new Color('#8f9695')
const burnt = new Color('#4b3b34')
const dark = new Color('#1d2022')
const rubber = new Color('#1c1d1d')
const hub = new Color('#3d6b3c')
const amber = new Color('#7a5716')
const white = new Color('#e4e4de')
const red = new Color('#a82a26')
const yellow = new Color('#d2b04c')
const concrete = new Color('#c3bfb3')

/** Metres from the ground to the wheels */
const base = 0.55
/** Shape of the cross-section: 2 is an ellipse, more is boxier */
const [round, boxy] = [2.4, 5]
/** The side below which the paint is pale, as an angle under the middle */
const seam = 0.4

const nose: Section[] = [[7.9, 1.72, 0.02, 0.02], [7.5, 1.74, 0.12, 0.12], [6.9, 1.78, 0.26, 0.27], [6.1, 1.83, 0.4, 0.42], [5.3, 1.88, 0.5, 0.54]]
const hull: Section[] = [[5.3, 1.88, 0.5, 0.54], [4.4, 1.94, 0.58, 0.65], [3, 2, 0.63, 0.72], [1.5, 2.04, 0.7, 0.76], [-0.5, 2.05, 0.78, 0.78], [-2.5, 2.05, 0.78, 0.76], [-4.5, 2.05, 0.7, 0.7], [-6.2, 2.05, 0.6, 0.6], [-7, 2.05, 0.54, 0.54]]
const nozzle: Section[] = [[-7, 2.05, 0.52, 0.52], [-7.5, 2.05, 0.47, 0.47], [-7.75, 2.05, 0.43, 0.43]]
const spine: Section[] = [[2.5, 2.62, 0.4, 0.42], [1.2, 2.66, 0.36, 0.34], [-1, 2.66, 0.3, 0.27], [-3.6, 2.6, 0.2, 0.2], [-6.6, 2.5, 0.1, 0.12]]
const canopy: Section[] = [[4.75, 2.5, 0.12, 0.05], [4.3, 2.52, 0.33, 0.29], [3.7, 2.55, 0.41, 0.46], [3, 2.58, 0.42, 0.48], [2.45, 2.62, 0.4, 0.42]]
const duct: Section[] = [[2.75, 2.02, 0.27, 0.6], [1.2, 2.03, 0.27, 0.6], [-0.8, 2.04, 0.24, 0.55], [-2.6, 2.05, 0.18, 0.46], [-4.2, 2.05, 0.06, 0.3]]
/** Distance of the ducts from the middle, beside every section */
const ductAt = [0.95, 0.95, 0.88, 0.76, 0.64]

const hullPaint: Patch[] = [{ colour: tan, to: 0.05 }, { colour: olive, to: 0.17 }, { colour: tan, to: 0.3 }, { colour: rust, to: 0.45 }, { colour: olive, to: 0.6 }, { colour: tan, to: 0.74 }, { colour: rust, to: 0.88 }, { colour: olive, to: 1 }]
const ductPaint: Patch[] = [{ colour: rust, to: 0.3 }, { colour: olive, to: 0.55 }, { colour: tan, to: 0.8 }, { colour: rust, to: 1 }]
const spinePaint: Patch[] = [{ colour: rust, to: 0.3 }, { colour: tan, to: 0.55 }, { colour: olive, to: 0.8 }, { colour: rust, to: 1 }]
const wingPaint: Patch[] = [{ colour: olive, to: 0.22 }, { colour: tan, to: 0.42 }, { colour: rust, to: 0.62 }, { colour: olive, to: 0.82 }, { colour: tan, to: 1 }]
const finPaint: Patch[] = [{ colour: rust, to: 0.22 }, { colour: olive, to: 0.5 }, { colour: tan, to: 0.78 }, { colour: olive, to: 1 }]
const tailPaint: Patch[] = [{ colour: rust, to: 0.45 }, { colour: tan, to: 1 }]

/** Flat surface that sticks out: reach from the body, front and back edge, height and half thickness at every station */
interface Blade { reach: number[]; lead: number[]; trail: number[]; level: number[]; half: number[] }

const wing: Blade = { reach: [0.75, 1.7, 5.7], lead: [2, 0.5, -3.3], trail: [-2.7, -2.4, -4.35], level: [2.52, 2.5, 2.3], half: [0.13, 0.12, 0.03] }
const tail: Blade = { reach: [0.5, 2.9], lead: [-4.9, -6.9], trail: [-7.1, -7.85], level: [2.05, 2.02], half: [0.07, 0.02] }
const fin: Blade = { reach: [2.45, 2.95, 3.4, 4.85], lead: [-0.6, -3, -4.2, -6], trail: [-6.8, -6.95, -7.05, -7.4], level: [0, 0, 0, 0], half: [0.1, 0.09, 0.08, 0.03] }

/** Swing-wing fighter MiG-23 on its own wheels on a low yellow base, wings half swept; commons 93828794. The nose points to the front of the spot */
export function addFighterMonument(spot: Spot) {
  spot.box({ material: 'plaster', min: [-2.6, -0.4, -5.2], max: [2.6, base - 0.06, 6], colour: yellow })
  spot.box({ material: 'wornConcrete', min: [-2.7, base - 0.1, -5.3], max: [2.7, base, 6.1], colour: concrete })
  addBody({ spot, sections: nose, paint: [{ colour: radome, to: 1 }], under: radome })
  addBody({ spot, sections: hull, paint: hullPaint, under: belly })
  addBody({ spot, sections: nozzle, paint: [{ colour: burnt, to: 1 }], under: burnt })
  addCap({ spot, section: [-7.55, 2.05, 0.45, 0.45], colour: dark, isFront: false })
  addBody({ spot, sections: spine, paint: spinePaint, under: rust })
  addBody({ spot, sections: canopy, paint: [{ colour: amber, to: 1 }], under: tan })
  for (const at of [4.2, 3.55, 2.5]) addFrame({ spot, at })
  spot.tube({ material: 'metal', path: [point(0, 1.72, 7.85), point(0, 1.72, 8.7)], radii: [0.025, 0.012], sides: 6, colour: steel })
  for (const side of [-1, 1]) {
    addBody({ spot, sections: duct, paint: ductPaint, under: belly, side, power: boxy })
    addCap({ spot, section: [2.73, 2.02, 0.23, 0.55], colour: dark, isFront: true, shift: side * 0.95, power: boxy })
    // the plate that keeps slow air out of the intake
    spot.box({ material: 'metal', min: [side * 0.69 - 0.015, base + 1.5, 2.6], max: [side * 0.69 + 0.015, base + 2.55, 3.25], colour: tan })
    addBlade({ spot, blade: wing, side, paint: wingPaint })
    addBlade({ spot, blade: tail, side, paint: tailPaint })
    addNumber({ spot, side })
    addStar({ spot, side })
    addMainGear({ spot, side })
  }
  addFin(spot)
  // the lower fin is folded to the side on the ground
  spot.quad({ material: 'metal', corners: [point(0.1, 1.5, -4.4), point(0.95, 1.38, -5.3), point(0.95, 1.38, -6.5), point(0.1, 1.5, -6.7)], colour: belly })
  spot.quad({ material: 'metal', corners: [point(0.1, 1.48, -6.7), point(0.95, 1.36, -6.5), point(0.95, 1.36, -5.3), point(0.1, 1.48, -4.4)], colour: steel })
  addNoseGear(spot)
}

function point(u: number, y: number, w: number): Point3 {
  return [u, y + base, w]
}

/** Value between the stations of a list, at a share of the whole list or along its keys */
function between({ keys, values, at }: { keys: number[]; values: number[]; at: number }) {
  const isFalling = keys[0] > keys[keys.length - 1]
  const last = keys.length - 1
  const next = Math.max(1, Math.min(last, keys.findIndex((key) => (isFalling ? key <= at : key >= at)) < 0 ? last : keys.findIndex((key) => (isFalling ? key <= at : key >= at))))
  const share = (at - keys[next - 1]) / (keys[next] - keys[next - 1])
  return values[next - 1] + (values[next] - values[next - 1]) * Math.min(Math.max(share, 0), 1)
}

function sectionAt({ sections, w }: { sections: Section[]; w: number }): Section {
  const keys = sections.map(([at]) => at)
  const [y, half, high] = [1, 2, 3].map((part) => between({ keys, values: sections.map((section) => section[part]), at: w }))
  return [w, y, half, high]
}

function onRing({ section: [w, y, half, high], angle, shift = 0, power = round }: { section: Section; angle: number; shift?: number; power?: number }): Point3 {
  const bent = (value: number) => Math.sign(value) * Math.abs(value) ** (2 / power)
  return point(shift + half * bent(Math.cos(angle)), y + high * bent(Math.sin(angle)), w)
}

/** Closed body in camouflage above and one colour below */
function addBody({ spot, sections, paint, under, side = 0, power = round }: { spot: Spot; sections: Section[]; paint: Patch[]; under: Color; side?: number; power?: number }) {
  const [front, back] = [sections[0][0], sections[sections.length - 1][0]]
  const ring = (along: number, angle: number) => {
    const w = front + (back - front) * along
    const shift = side ? side * between({ keys: sections.map(([at]) => at), values: ductAt, at: w }) : 0
    return onRing({ section: sectionAt({ sections, w }), angle, shift, power })
  }
  addPatches({ spot, patches: paint, rows: 20, wave: 0.035, surface: (along, across) => ring(along, -seam + across * (Math.PI + seam * 2)) })
  addPatches({ spot, patches: [{ colour: under, to: 1 }], rows: 10, surface: (along, across) => ring(along, Math.PI + seam + across * (Math.PI - seam * 2)) })
}

function addCap({ spot, section, colour, isFront, shift = 0, power = round }: { spot: Spot; section: Section; colour: Color; isFront: boolean; shift?: number; power?: number }) {
  const corners = Array.from({ length: 16 }, (_, k) => onRing({ section, angle: (k / 16) * Math.PI * 2, shift, power }))
  const middle = point(shift, section[1], section[0])
  corners.forEach((corner, k) => {
    const next = corners[(k + 1) % 16]
    spot.quad({ material: 'metal', corners: isFront ? [middle, corner, next, next] : [middle, next, corner, corner], colour })
  })
}

/** Metal arch between two panes of the cockpit */
function addFrame({ spot, at }: { spot: Spot; at: number }) {
  const [w, y, half, high] = sectionAt({ sections: canopy, w: at })
  const path = Array.from({ length: 13 }, (_, k) => onRing({ section: [w, y, half + 0.005, high + 0.005], angle: (k / 12) * Math.PI }))
  spot.tube({ material: 'metal', path, radii: path.map(() => 0.025), sides: 5, colour: tan })
}

function onBlade({ blade: { reach, lead, trail, level, half }, along, across, face }: { blade: Blade; along: number; across: number; face: number }) {
  const out = reach[0] + (reach[reach.length - 1] - reach[0]) * along
  const [front, back, height, thick] = [lead, trail, level, half].map((values) => between({ keys: reach, values, at: out }))
  // thickest a third behind the front edge
  return { out, w: front + (back - front) * across, height: height + face * thick * Math.sin(Math.PI * across ** 0.65) }
}

function addBlade({ spot, blade, side, paint }: { spot: Spot; blade: Blade; side: number; paint: Patch[] }) {
  for (const face of [1, -1]) {
    addPatches({
      spot, patches: face > 0 ? paint : [{ colour: belly, to: 1 }], wave: 0.06, isTurned: side * face < 0,
      surface: (along, across) => {
        const { out, w, height } = onBlade({ blade, along, across, face })
        return point(side * out, height, w)
      },
    })
  }
}

function addFin(spot: Spot) {
  for (const face of [1, -1]) {
    addPatches({
      spot, patches: finPaint, wave: 0.06, isTurned: face > 0,
      surface: (along, across) => {
        const { out, w, height } = onBlade({ blade: fin, along, across, face })
        return point(height, out, w)
      },
    })
  }
}

/** Red tactical number with a white rim on both sides below the cockpit */
function addNumber({ spot, side }: { spot: Spot; side: number }) {
  const place = (lift: number) => (right: number, up: number): Point3 => {
    const w = (side > 0 ? 4.55 : 3.35) - side * right
    const [, y, half, high] = sectionAt({ sections: hull, w })
    const height = 1.72 + up
    return point(side * (half * (1 - Math.min(Math.abs((height - y) / high), 0.98) ** round) ** (1 / round) + lift), height, w)
  }
  addPaintedNumber({ spot, text: '23', height: 0.62, stroke: 0.17, colour: white, place: place(0.012) })
  addPaintedNumber({ spot, text: '23', height: 0.62, stroke: 0.1, colour: red, place: place(0.022) })
}

/** Red star with a white rim on the fin */
function addStar({ spot, side }: { spot: Spot; side: number }) {
  for (const [radius, colour, lift] of [[0.43, white, 0.1], [0.34, red, 0.11]] as const) {
    for (let k = 0; k < 5; k++) {
      const corner = (turn: number, reach: number) => point(side * lift, 3.62 + Math.cos(turn) * reach, -5.75 - side * Math.sin(turn) * reach)
      const turn = (k * Math.PI * 2) / 5
      const inner = radius * 0.4
      spot.quad({ material: 'metal', corners: [corner(0, 0), corner(turn + Math.PI / 5, inner), corner(turn, radius), corner(turn - Math.PI / 5, inner)], colour })
    }
  }
}

function addWheel({ spot, at: [u, w], radius, half }: { spot: Spot; at: [number, number]; radius: number; half: number }) {
  const across = (offsets: number[], radii: number[], colour: Color) => spot.tube({ material: 'metal', path: offsets.map((offset) => point(u + offset, radius, w)), radii, sides: 18, colour })
  across([-half, -half + 0.001, -half * 0.5, half * 0.5, half - 0.001, half], [radius * 0.5, radius * 0.88, radius, radius, radius * 0.88, radius * 0.5], rubber)
  across([-half * 0.8, -half * 0.8 + 0.001, half * 0.8 - 0.001, half * 0.8], [0.001, radius * 0.55, radius * 0.55, 0.001], hub)
}

function addNoseGear(spot: Spot) {
  spot.tube({ material: 'metal', path: [point(0, 1.4, 4.1), point(0, 0.3, 4.35)], radii: [0.07, 0.05], sides: 8, colour: steel })
  spot.tube({ material: 'metal', path: [point(0, 1.35, 3.3), point(0, 0.75, 4.2)], radii: [0.03, 0.03], sides: 6, colour: steel })
  for (const side of [-1, 1]) {
    addWheel({ spot, at: [side * 0.17, 4.4], radius: 0.27, half: 0.07 })
    spot.box({ material: 'metal', min: [side * 0.3 - 0.012, base + 0.95, 3.4], max: [side * 0.3 + 0.012, base + 1.42, 4.5], colour: belly })
  }
}

/** The bent legs of this type stand out sideways under the ducts */
function addMainGear({ spot, side }: { spot: Spot; side: number }) {
  const out = side * 1.32
  spot.tube({ material: 'metal', path: [point(side * 0.5, 1.45, -0.9), point(side * 0.95, 1.02, -1), point(out - side * 0.16, 0.95, -1.05), point(out - side * 0.16, 0.42, -1.2)], radii: [0.12, 0.11, 0.09, 0.07], sides: 8, colour: steel })
  spot.tube({ material: 'metal', path: [point(side * 0.55, 1.4, -0.2), point(side * 1.05, 0.95, -0.95)], radii: [0.05, 0.05], sides: 6, colour: steel })
  addWheel({ spot, at: [out, -1.2], radius: 0.42, half: 0.13 })
  spot.box({ material: 'metal', min: [Math.min(out - side * 0.1, out + side * 0.16), base + 0.86, -1.75], max: [Math.max(out - side * 0.1, out + side * 0.16), base + 0.89, -0.7], colour: belly })
  spot.box({ material: 'metal', min: [side * 0.82 - 0.012, base + 0.75, -1.9], max: [side * 0.82 + 0.012, base + 1.45, -0.3], colour: belly })
}
