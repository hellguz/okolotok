import { Color, Vector3 } from 'three/webgpu'
import type { MeshBuilder } from '../../geometry/mesh-builder'
import type { Area, Barrier, BarrierKind, Point2 } from '../area'
import { floorHeight } from '../floor-height'
import { groundHeight } from '../ground-height'
import { addBeam } from './add-beam'
import { addDiamondPanel } from './add-diamond-panel'
import { addPickets } from './add-pickets'
import { addUprightSheet } from './add-upright-sheet'
import { addOvals } from './add-ovals'
import type { StreetMaterial, StreetParts } from './street-parts'

/** All sizes in metres; half values reach to both sides of the line */
interface Look {
  /** Distance between posts */
  bay: number
  post?: { half: number; height: number; colour: Color; material?: StreetMaterial; cap?: 'pyramid' | 'plate' | 'knob' }
  /** Bars along the line */
  rails?: { y: number; half: number; height?: number; colour: Color; offset?: number }[]
  /** Thin upright bars between two heights */
  bars?: { gap: number; half: number; from: number; to: number; colour: Color }
  /** Low wall under everything else */
  foot?: { half: number; height: number; colour: Color; material: StreetMaterial }
  /** Closed or woven sheet between the posts */
  sheet?: { from: number; to: number; colour: Color; material: StreetMaterial; half?: number }
  /** Slanted bars that cross in every bay, between two heights */
  cross?: { from: number; to: number; colour: Color }
  /** Upright cast-iron ovals side by side; wider than their gap they overlap */
  ovals?: { gap: number; width: number; from: number; to: number; half: number; colour: Color }
  balusters?: { gap: number; from: number; to: number; colour: Color }
  /** Sheet with upright ribs or boards, seen from both sides */
  upright?: { from: number; to: number; colour: Color; material: StreetMaterial; isTurned?: boolean; half: number }
  pickets?: { gap: number; width: number; from: number; to: number; offset: number; colour: Color }
  /** Concrete panels with diamonds on both sides */
  diamonds?: Color
}

const black = new Color('#1d2022')
const dark = new Color('#2b3032')
const white = new Color('#e8e4da')
const roadGrey = new Color('#767a7b')
const cream = new Color('#d9cf9f')
const green = new Color('#2f5a44')
const weathered = new Color('#a39b8b')
const coping = new Color('#4a4744')
const stone = new Color('#b9b6ac')
const bridgeRail = new Color('#b0685c')
const paleWall = new Color('#bdbab1')
const panelGreen = new Color('#3f7f68')
const concrete = new Color('#96958f')
const pinkFoot = new Color('#a8665c')
const yardGrey = new Color('#3f474b')

const postBrown = new Color('#43342b')
const sheetBrown = new Color('#4c3426')
const fenceBrick = new Color('#96583f')
const greyWood = new Color('#8a837a')
const picketGreen = new Color('#5d7a5a')
const wireGrey = new Color('#8e9294')
const pipeBlue = new Color('#2f5f9e')
const paleBrick = new Color('#cdb06f')
const oldConcrete = new Color('#a5a196')
const fenceRed = new Color('#6e2c2c')
const kerbWhite = new Color('#cfccc2')

const looks: Record<BarrierKind, Look> = {
  bars: { bay: 2.5, post: { half: 0.04, height: 1.75, colour: yardGrey }, rails: [{ y: 0.2, half: 0.02, colour: yardGrey }, { y: 1.5, half: 0.02, colour: yardGrey }], bars: { gap: 0.14, half: 0.009, from: 0.1, to: 1.68, colour: yardGrey } },
  // photo 846948195901188: black rail with a flat top on a small kerb
  'low-bars': { bay: 2, post: { half: 0.03, height: 1.1, colour: black }, foot: { half: 0.08, height: 0.12, colour: stone, material: 'plaster' }, rails: [{ y: 0.24, half: 0.016, colour: black }, { y: 1.1, half: 0.028, height: 0.014, colour: black }], bars: { gap: 0.13, half: 0.009, from: 0.24, to: 1.1, colour: black } },
  wall: { bay: 6, foot: { half: 0.11, height: 1.5, colour: paleWall, material: 'plaster' }, rails: [{ y: 1.53, half: 0.16, height: 0.04, colour: paleWall }] },
  // photos 1296690294117334 and 4204372262956440: high whitewashed wall with a dark coping
  whitewashed: { bay: 6, foot: { half: 0.14, height: 2.4, colour: white, material: 'plaster' }, rails: [{ y: 2.44, half: 0.19, height: 0.06, colour: coping }] },
  // photo 2567070303730619: grey wall behind the bus stops
  concrete: { bay: 4, foot: { half: 0.08, height: 2.3, colour: concrete, material: 'plaster' }, rails: [{ y: 2.33, half: 0.11, height: 0.05, colour: concrete }] },
  mesh: { bay: 2.5, post: { half: 0.03, height: 2.05, colour: green }, rails: [{ y: 0.15, half: 0.015, colour: green }, { y: 1.95, half: 0.015, colour: green }], sheet: { from: 0.1, to: 1.98, colour: green, material: 'wire' } },
  cage: { bay: 3, post: { half: 0.04, height: 4, colour: green }, rails: [{ y: 0.12, half: 0.02, colour: green }, { y: 2, half: 0.02, colour: green }, { y: 3.95, half: 0.02, colour: green }], sheet: { from: 0.1, to: 3.95, colour: green, material: 'wire' } },
  // photo 1292213524530569: heavy white pillars with pointed caps, near-black panels on a white foot
  park: { bay: 4, post: { half: 0.25, height: 2.45, colour: white, material: 'plaster', cap: 'pyramid' }, foot: { half: 0.14, height: 0.42, colour: white, material: 'plaster' }, rails: [{ y: 0.62, half: 0.022, colour: black }, { y: 1.98, half: 0.022, colour: black }], bars: { gap: 0.13, half: 0.011, from: 0.5, to: 2.16, colour: black } },
  institution: { bay: 3, post: { half: 0.05, height: 2.25, colour: black }, foot: { half: 0.14, height: 0.4, colour: pinkFoot, material: 'plaster' }, rails: [{ y: 0.6, half: 0.018, colour: black }, { y: 1.95, half: 0.018, colour: black }], bars: { gap: 0.13, half: 0.01, from: 0.5, to: 2.2, colour: black } },
// photo 968823457206624: old pale rail with a round knob on every post
  low: { bay: 2, post: { half: 0.032, height: 0.86, colour: weathered, cap: 'knob' }, rails: [{ y: 0.74, half: 0.022, colour: weathered }, { y: 0.42, half: 0.018, colour: weathered }] },
  // open photo 194366006: white bars with a reddish handrail on the bridge over the railway
  'white-bars': { bay: 2, post: { half: 0.025, height: 1.12, colour: paleWall }, rails: [{ y: 0.13, half: 0.016, colour: paleWall }, { y: 0.86, half: 0.016, colour: paleWall }, { y: 1.12, half: 0.034, colour: bridgeRail }], bars: { gap: 0.14, half: 0.008, from: 0.13, to: 0.86, colour: paleWall } },
  guardrail: { bay: 1.8, post: { half: 0.05, height: 1.1, colour: roadGrey }, rails: [-0.11, 0.11].flatMap((offset) => [{ y: 0.55, half: 0.03, height: 0.13, colour: roadGrey, offset }, { y: 0.98, half: 0.03, height: 0.1, colour: roadGrey, offset }]) },
  handrail: { bay: 1.4, post: { half: 0.02, height: 1.05, colour: dark }, rails: [{ y: 1.06, half: 0.03, colour: dark }, { y: 0.4, half: 0.012, colour: dark }, { y: 0.72, half: 0.012, colour: dark }] },
  pavement: { bay: 2, post: { half: 0.03, height: 1.12, colour: black }, rails: [{ y: 0.18, half: 0.018, colour: black }, { y: 0.8, half: 0.014, colour: black }, { y: 1.08, half: 0.022, colour: black }], bars: { gap: 0.5, half: 0.01, from: 0.18, to: 1.08, colour: black }, cross: { from: 0.18, to: 0.8, colour: black } },
  // photo 509375963537610: thick posts on a dark foot
  bridge: { bay: 2.2, post: { half: 0.09, height: 1.25, colour: black }, foot: { half: 0.13, height: 0.14, colour: dark, material: 'metal' }, rails: [{ y: 0.26, half: 0.03, colour: black }, { y: 0.98, half: 0.02, colour: black }, { y: 1.15, half: 0.05, colour: black }], bars: { gap: 0.13, half: 0.017, from: 0.2, to: 1.14, colour: black } },
  // photos 736605917006496 and 198690105244472: ovals that overlap under a broad top band
  'oval-railing': { bay: 3, post: { half: 0.07, height: 1.12, colour: black }, rails: [{ y: 0.12, half: 0.03, colour: black }, { y: 0.94, half: 0.018, colour: black }, { y: 1.08, half: 0.055, height: 0.04, colour: black }], ovals: { gap: 0.2, width: 0.34, from: 0.13, to: 0.94, half: 0.014, colour: black } },
  // white concrete posts with a dark panel between them where the railing ends on the bank
  'end-posts': { bay: 2.6, post: { half: 0.19, height: 1.35, colour: white, material: 'plaster', cap: 'plate' }, rails: [{ y: 1.08, half: 0.05, height: 0.04, colour: black }], sheet: { from: 0.1, to: 1.05, colour: dark, material: 'metal', half: 0.03 } },
  // photo 234483818539290: light fence along the tram bank
  'green-bars': { bay: 2, post: { half: 0.025, height: 1, colour: green }, rails: [{ y: 0.14, half: 0.016, colour: green }, { y: 0.92, half: 0.016, colour: green }], bars: { gap: 0.13, half: 0.007, from: 0.14, to: 0.92, colour: green } },
  parapet: { bay: 3, foot: { half: 0.2, height: 0.85, colour: stone, material: 'stone' }, rails: [{ y: 0.9, half: 0.26, height: 0.06, colour: stone }] },
  balustrade: { bay: 4.6, post: { half: 0.24, height: 1.65, colour: cream, material: 'plaster', cap: 'plate' }, foot: { half: 0.18, height: 0.38, colour: cream, material: 'plaster' }, rails: [{ y: 1.5, half: 0.17, height: 0.1, colour: cream }], balusters: { gap: 0.36, from: 0.38, to: 1.42, colour: cream } },
  panels: { bay: 3, post: { half: 0.09, height: 2.4, colour: panelGreen, material: 'plaster' }, sheet: { from: 0, to: 2.3, colour: panelGreen, material: 'plaster', half: 0.05 } },
  // village fences
  corrugated: { bay: 2.5, post: { half: 0.03, height: 1.98, colour: postBrown }, rails: [{ y: 0.45, half: 0.014, height: 0.02, colour: postBrown, offset: -0.03 }, { y: 1.6, half: 0.014, height: 0.02, colour: postBrown, offset: -0.03 }, { y: 2.03, half: 0.028, height: 0.02, colour: postBrown }], upright: { from: 0.06, to: 2.03, colour: sheetBrown, material: 'profiledSheet', half: 0.018 } },
  'brick-posts': { bay: 3, post: { half: 0.19, height: 2.1, colour: fenceBrick, material: 'redBrick', cap: 'pyramid' }, foot: { half: 0.14, height: 0.4, colour: fenceBrick, material: 'redBrick' }, rails: [{ y: 1.93, half: 0.028, height: 0.02, colour: postBrown }], upright: { from: 0.4, to: 1.93, colour: sheetBrown, material: 'profiledSheet', half: 0.018 } },
  picket: { bay: 2.4, post: { half: 0.045, height: 1.15, colour: greyWood, material: 'timber' }, rails: [{ y: 0.35, half: 0.02, height: 0.035, colour: greyWood, offset: 0.045 }, { y: 0.95, half: 0.02, height: 0.035, colour: greyWood, offset: 0.045 }], pickets: { gap: 0.13, width: 0.085, from: 0.08, to: 1.25, offset: 0.08, colour: picketGreen } },
  'board-fence': { bay: 2.5, post: { half: 0.05, height: 1.7, colour: greyWood, material: 'timber' }, rails: [{ y: 0.4, half: 0.02, height: 0.035, colour: greyWood, offset: 0.05 }, { y: 1.45, half: 0.02, height: 0.035, colour: greyWood, offset: 0.05 }], pickets: { gap: 0.142, width: 0.135, from: 0.04, to: 1.75, offset: 0.085, colour: greyWood } },
  'chain-link': { bay: 2.5, post: { half: 0.024, height: 1.6, colour: postBrown }, rails: [{ y: 1.5, half: 0.004, colour: wireGrey }, { y: 0.15, half: 0.004, colour: wireGrey }], sheet: { from: 0.06, to: 1.52, colour: wireGrey, material: 'wire' } },
  // commons 93828794: white pipe sections around the bus yard
  crowd: { bay: 2.5, post: { half: 0.02, height: 1.08, colour: white }, rails: [{ y: 0.2, half: 0.016, colour: white }, { y: 1.08, half: 0.02, colour: white }], bars: { gap: 0.13, half: 0.008, from: 0.2, to: 1.08, colour: white } },
  // photo 309061074021490: blue posts, blue and white pipes
  'pipe-rail': { bay: 2.2, post: { half: 0.035, height: 0.95, colour: pipeBlue }, rails: [{ y: 0.9, half: 0.026, colour: white }, { y: 0.5, half: 0.022, colour: pipeBlue }] },
  // photo 205663894528295: black forged fence with a row of rings and spear tips
  forged: { bay: 2.5, post: { half: 0.04, height: 2, colour: black, cap: 'knob' }, rails: [{ y: 0.15, half: 0.016, colour: black }, { y: 1.42, half: 0.016, colour: black }, { y: 1.68, half: 0.016, colour: black }], bars: { gap: 0.14, half: 0.008, from: 0.15, to: 1.86, colour: black }, ovals: { gap: 0.28, width: 0.22, from: 1.44, to: 1.66, half: 0.009, colour: black } },
  // photos of 2017, x 40 to 50, z 28 to 75: posts of yellow brick with metal caps, brown sheet between them
  'pale-brick-posts': { bay: 3.2, post: { half: 0.25, height: 2.45, colour: paleBrick, material: 'redBrick', cap: 'pyramid' }, foot: { half: 0.16, height: 0.35, colour: paleBrick, material: 'redBrick' }, upright: { from: 0.35, to: 2.3, colour: sheetBrown, material: 'profiledSheet', half: 0.02 } },
  // photo 499295447932229: low stone kerb around a flower bed
  'bed-kerb': { bay: 1, foot: { half: 0.05, height: 0.06, colour: weathered, material: 'stone' } },
  'diamond-concrete': { bay: 4, diamonds: oldConcrete },
  // school of Kubinka-8, photo 1244593: dark red panels of thin bars, a second rail near the top
  'red-bars': { bay: 2.9, post: { half: 0.04, height: 1.75, colour: fenceRed }, rails: [{ y: 0.18, half: 0.018, colour: fenceRed }, { y: 1.55, half: 0.014, colour: fenceRed }, { y: 2, half: 0.02, colour: fenceRed }], bars: { gap: 0.15, half: 0.009, from: 0.18, to: 2, colour: fenceRed } },
  // whitewashed kerb round the lawns of the same yard
  'white-kerb': { bay: 1, foot: { half: 0.075, height: 0.14, colour: kerbWhite, material: 'plaster' } },
}
const [east, south] = [new Vector3(1, 0, 0), new Vector3(0, 0, 1)]
/** Height above the post and radius of a round knob */
const knobShape = [[-0.01, 0.045], [0.015, 0.045], [0.03, 0.03], [0.06, 0.062], [0.1, 0.066], [0.135, 0.045], [0.15, 0.005]]
/** Share of the height and radius of the thick turned balusters */
const balusterShape = [[0, 0.09], [0.08, 0.09], [0.12, 0.06], [0.35, 0.11], [0.5, 0.1], [0.8, 0.05], [0.92, 0.085], [1, 0.085]]

/** Fences, railings, guard rails, parapets and garden walls, each kind as photos show it */
export function addBarriers({ area, parts }: { area: Area; parts: StreetParts }) {
  for (const barrier of area.street.barriers) addBarrier({ area, parts, barrier })
  // the steel barrier between both directions of the avenue
  for (const points of area.medians) addBarrier({ area, parts, barrier: { kind: 'guardrail', points, onDeck: 0 } })
}

function addBarrier({ area, parts, barrier: { kind, points, onDeck, bay = looks[kind].bay, height, colour } }: { area: Area; parts: StreetParts; barrier: Barrier }) {
  const plain = colour ? withColour({ look: looks[kind], colour: new Color(colour) }) : looks[kind]
  const look = height ? withHeight({ look: plain, height }) : plain
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]]
    const bays = Math.max(Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / bay), 1)
    for (let k = 0; k < bays; k++) {
      const [from, to] = [k / bays, (k + 1) / bays].map((t) => footOf({ area, at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], onDeck }))
      const isEnd = i === points.length - 1 && k === bays - 1
      addBay({ parts, look, from, to, isOuter: isEnd || (i === 1 && k === 0) })
      for (const foot of isEnd ? [from, to] : [from]) addPost({ parts, look, foot, along: new Vector3().subVectors(to, from) })
    }
  }
}

function withColour({ look, colour }: { look: Look; colour: Color }): Look {
  const { upright, pickets, diamonds } = look
  return { ...look, upright: upright && { ...upright, colour }, pickets: pickets && { ...pickets, colour }, diamonds: diamonds && colour }
}

/** The same fence with other posts, and its rails and bars at the same share of their height */
function withHeight({ look, height }: { look: Look; height: number }): Look {
  if (!look.post) throw new Error('Only a fence with posts can get another height')
  const share = height / look.post.height
  return {
    ...look,
    post: { ...look.post, height },
    rails: look.rails?.map((rail) => ({ ...rail, y: rail.y * share })),
    bars: look.bars && { ...look.bars, from: look.bars.from * share, to: look.bars.to * share },
    upright: look.upright && { ...look.upright, to: look.upright.to * share },
    pickets: look.pickets && { ...look.pickets, to: look.pickets.to * share },
  }
}

function footOf({ area, at: [x, z], onDeck }: { area: Area; at: Point2; onDeck: number }) {
  return new Vector3(x, floorHeight({ area, x, z, feet: onDeck ? Infinity : groundHeight({ area, x, z }) }), z)
}

function addPost({ parts, look: { post }, foot, along }: { parts: StreetParts; look: Look; foot: Vector3; along: Vector3 }) {
  if (!post) return
  const { half, height, colour, material = 'metal', cap } = post
  const right = along.clone().setY(0).normalize()
  const out = new Vector3(-right.z, 0, right.x)
  const builder = parts.at({ material, x: foot.x, z: foot.z })
  builder.box({ origin: foot, right, out, min: [-half, -0.3, -half], max: [half, height, half], colour })
  if (!cap) return
  if (cap === 'knob') {
    builder.tube({ path: knobShape.map(([y]) => raised(foot, height + y)), radii: knobShape.map(([, radius]) => radius), sides: 8, colour })
    return
  }
  const wide = half + 0.07
  builder.box({ origin: foot, right, out, min: [-wide, height, -wide], max: [wide, height + 0.1, wide], colour })
  if (cap === 'plate') {
    builder.box({ origin: foot, right, out, min: [-half * 0.8, height + 0.1, -half * 0.8], max: [half * 0.8, height + 0.24, half * 0.8], colour })
    return
  }
  const tip = foot.clone().setY(foot.y + height + 0.36)
  const ring = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, w]) => foot.clone().addScaledVector(right, u * wide).addScaledVector(out, w * wide).setY(foot.y + height + 0.1))
  ring.forEach((corner, i) => builder.triangle(corner, ring[(i + 1) % 4], tip, colour, [0, 0, 0.6, 0, 0.3, 0.4]))
}

function addBay({ parts, look, from, to, isOuter }: { parts: StreetParts; look: Look; from: Vector3; to: Vector3; isOuter: boolean }) {
  const { rails = [], bars, foot, sheet, cross, balusters, ovals, upright, pickets, diamonds } = look
  const metal = parts.at({ material: 'metal', x: from.x, z: from.z })
  const side = new Vector3().subVectors(to, from).setY(0).normalize().cross(new Vector3(0, 1, 0))
  const isMasonry = foot && foot.material !== 'metal'
  const railing = isMasonry && !bars ? parts.at({ material: foot.material, x: from.x, z: from.z }) : metal
  for (const { y, half, height, colour, offset = 0 } of rails) addBeam({ builder: railing, from: from.clone().addScaledVector(side, offset), to: to.clone().addScaledVector(side, offset), y, size: half, height, colour, hasEnds: isOuter })
  if (foot) addBeam({ builder: parts.at({ material: foot.material, x: from.x, z: from.z }), from, to, y: foot.height / 2 - 0.15, size: foot.half, height: foot.height / 2 + 0.15, colour: foot.colour, hasEnds: isOuter })
  if (bars) addUprights({ builder: metal, from, to, bars })
  if (cross) {
    addBeam({ builder: metal, from: raised(from, cross.from), to: raised(to, cross.to), y: 0, size: 0.01, colour: cross.colour })
    addBeam({ builder: metal, from: raised(from, cross.to), to: raised(to, cross.from), y: 0, size: 0.01, colour: cross.colour })
  }
  if (sheet) addSheet({ builder: parts.at({ material: sheet.material, x: from.x, z: from.z }), from, to, sheet })
  if (upright) addUprightSheet({ builder: parts.at({ material: upright.material, x: from.x, z: from.z }), from, to, low: upright.from, high: upright.to, half: upright.half, colour: upright.colour, isTurned: upright.isTurned })
  if (pickets) addPickets({ builder: parts.at({ material: 'boards', x: from.x, z: from.z }), from, to, gap: pickets.gap, width: pickets.width, low: pickets.from, high: pickets.to, offset: pickets.offset, colour: pickets.colour })
  if (diamonds) addDiamondPanel({ builder: parts.at({ material: 'wornConcrete', x: from.x, z: from.z }), from, to, colour: diamonds })
  if (ovals) addOvals({ builder: metal, from, to, ovals })
  if (balusters) addBalusters({ builder: parts.at({ material: 'plaster', x: from.x, z: from.z }), from, to, balusters })
}

/** Square bars without ends, which nobody sees */
function addUprights({ builder, from, to, bars: { gap, half, from: low, to: high, colour } }: { builder: MeshBuilder; from: Vector3; to: Vector3; bars: NonNullable<Look['bars']> }) {
  const count = Math.max(Math.round(from.distanceTo(to) / gap), 1)
  for (let i = 1; i < count; i++) {
    const middle = from.clone().lerp(to, i / count)
    const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([u, w]) => middle.clone().addScaledVector(east, u * half).addScaledVector(south, w * half))
    corners.forEach((corner, k) => {
      const next = corners[(k + 1) % 4]
      builder.quad(raised(corner, low), raised(next, low), raised(next, high), raised(corner, high), [0, 0, half * 2, high - low], colour)
    })
  }
}

function addSheet({ builder, from, to, sheet: { from: low, to: high, colour, half } }: { builder: MeshBuilder; from: Vector3; to: Vector3; sheet: NonNullable<Look['sheet']> }) {
  if (half) {
    addBeam({ builder, from, to, y: (low + high) / 2, size: half, height: (high - low) / 2, colour })
    return
  }
  builder.quad(raised(from, low), raised(to, low), raised(to, high), raised(from, high), [0, 0, from.distanceTo(to), high - low], colour)
}

function addBalusters({ builder, from, to, balusters: { gap, from: low, to: high, colour } }: { builder: MeshBuilder; from: Vector3; to: Vector3; balusters: NonNullable<Look['balusters']> }) {
  const count = Math.max(Math.round(from.distanceTo(to) / gap), 1)
  for (let i = 1; i < count; i++) {
    const middle = from.clone().lerp(to, i / count)
    builder.tube({ path: balusterShape.map(([t]) => raised(middle, low + (high - low) * t)), radii: balusterShape.map(([, radius]) => radius), colour })
  }
}

function raised(point: Vector3, height: number) {
  return point.clone().setY(point.y + height)
}
