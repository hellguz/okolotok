import { Color } from 'three/webgpu'
import type { MoscowItemKind } from '../area'
import { addBar } from './add-bar'
import { addGiantFlowers } from './add-giant-flowers'
import type { Point3, Spot } from './spot'

const granite = new Color('#9a948b')
const darkGranite = new Color('#77716a')
const groove = new Color('#4b4641')
const earth = new Color('#3a3024')
const iron = new Color('#1f2325')
const mast = new Color('#4a5054')
const box = new Color('#30363a')
const screen = new Color('#8fa6a8')
const paint = new Color('#2f8a58')
const warning = new Color('#d8b02e')
const wire = new Color('#2b2f31')
const tinsel = ['#cfc8b6', '#a9a295', '#8c8678'].map((colour) => new Color(colour))
const globes = ['#8a5a78', '#b08a3a', '#6a5f86'].map((colour) => new Color(colour))
const pale = new Color('#b9bdbf')
const concrete = new Color('#8f8a83')
const plank = new Color('#8c8377')
const seatSlats = ['#6b5a4c', '#5e4f43'].map((colour) => new Color(colour))
const bareLimb = new Color('#7d746b')
const reed = ['#b08a52', '#9c7844', '#c29c62'].map((colour) => new Color(colour))
const orange = new Color('#d9481f')
const white = new Color('#e6e4de')
const steel = new Color('#8d9193')
const hole = new Color('#26292b')
const bandRed = new Color('#a8323a')
const warningYellow = new Color('#d9b02c')
const warningOrange = new Color('#d8542b')
const cloth = new Color('#e4dcc8')
const darkCloth = new Color('#3b3936')
const arrowGreen = new Color('#37d69a')
const needles = ['#2f4a2c', '#3a5733', '#284026'].map((colour) => new Color(colour))
const brown = new Color('#4a2a24')
const frost = new Color('#d9dcdc')
const red = new Color('#b8302a')
const leaves = ['#c9962b', '#b9822a', '#d8ae3c', '#8d5a26'].map((colour) => new Color(colour))
const blossoms = ['#a8382c', '#8f2f2a', '#b5543a', '#5f4a2c'].map((colour) => new Color(colour))
const chips = ['#8a6a48', '#765a3e', '#9c7c58', '#6a5038'].map((colour) => new Color(colour))
const fillings = [leaves, blossoms, chips, chips]
/** Design of the square tubs along the eastern half of Kuznetsky Most */
const squareTub = 3
/** Texture places that tell the material which cloth is there in season (above 1) and which out of season */
const [inSeason, outOfSeason] = [[2, 0, 2, 1], [0, 0, 0, 1]]
/** Half width of a square parasol, height of its rim and top */
const shade = { half: 1.75, rim: 2.45, top: 3.1, valance: 0.14 }
/** Place in the leaf texture whose leaves stay all year */
const evergreen = [0.3, 0.3, 0.4, 0.4]

type Draw = (options: { spot: Spot; design: number }) => void

const draw: Record<MoscowItemKind, Draw> = {
  'granite-post': addGranitePost, 'granite-stub': addGraniteStub, 'granite-tub': addGraniteTub, 'parking-terminal': addParkingTerminal, 'square-bin': addSquareBin, 'antenna-mast': addAntennaMast, 'trunk-cage': addTrunkCage, 'granite-bed': addGraniteBed, 'concrete-bench': addConcreteBench, 'map-stele': addMapStele, 'chain-post': addChainPost, 'light-strings': addLightStrings, 'slat-seat': addSlatSeat, 'granite-step': addGraniteStep, 'ring-post': addRingPost, 'side-parasol': addSideParasol, 'signal-arm': addSignalArm, 'signal-plates': addSignalPlates, 'fir-tub': addFirTub,
  'flower-door': ({ spot }) => addGiantFlowers({ spot, isTub: false }), 'tulip-tub': ({ spot }) => addGiantFlowers({ spot, isTub: true }),
}

/** Furniture of the streets in the middle of Moscow, after photos of Rozhdestvenka and Kuznetsky Most */
export function addMoscowItem({ spot, kind, design = 0 }: { spot: Spot; kind: MoscowItemKind; design?: number }) {
  draw[kind]({ spot, design })
}

/** Four-sided post that narrows upwards, with a low pyramid on top */
function addGranitePost({ spot }: { spot: Spot }) {
  addSquareTower({ spot, rows: [[-0.1, 0.21], [0.84, 0.155], [0.94, 0.02]], colour: granite })
}

/** Low round post along the kerb */
function addGraniteStub({ spot }: { spot: Spot }) {
  spot.turned({ material: 'plinth', at: [0, 0], profile: [[-0.1, 0.19], [0.42, 0.16], [0.47, 0.13], [0.48, 0.003]], sides: 16, colour: granite })
}

/** Long granite tub that widens upwards with arches cut into its sides; design 0 is full of yellow leaves, 1 of red flowers, 2 of bark */
function addGraniteTub({ spot, design }: { spot: Spot; design: number }) {
  const [wide, deep, tall, rim] = design === squareTub ? [0.52, 0.52, 0.82, 0.1] : [1.25, 0.6, 0.56, 0.11]
  const [low, high] = [[wide - 0.07, deep - 0.07], [wide, deep]]
  for (const side of [1, -1]) {
    spot.quad({ material: 'plinth', corners: [[-side * low[0], -0.05, side * low[1]], [side * low[0], -0.05, side * low[1]], [side * high[0], tall, side * high[1]], [-side * high[0], tall, side * high[1]]], colour: darkGranite })
    spot.quad({ material: 'plinth', corners: [[side * low[0], -0.05, side * low[1]], [side * low[0], -0.05, -side * low[1]], [side * high[0], tall, -side * high[1]], [side * high[0], tall, side * high[1]]], colour: darkGranite })
    spot.box({ material: 'plinth', min: [-wide, tall - 0.02, side > 0 ? deep - rim : -deep], max: [wide, tall + 0.02, side > 0 ? deep : -deep + rim], colour: granite })
    spot.box({ material: 'plinth', min: [side > 0 ? wide - rim : -wide, tall - 0.02, -deep + rim], max: [side > 0 ? wide : -wide + rim, tall + 0.02, deep - rim], colour: granite })
    for (const middle of design === squareTub ? [-0.1, 0.1] : [-0.78, -0.26, 0.26, 0.78]) addArch({ spot, middle, side, deep, tall })
  }
  spot.quad({ material: 'hedge', corners: [[-wide + rim, tall - 0.06, deep - rim], [wide - rim, tall - 0.06, deep - rim], [wide - rim, tall - 0.06, -deep + rim], [-wide + rim, tall - 0.06, -deep + rim]], colour: earth })
  addFilling({ spot, half: [wide - rim - 0.04, deep - rim - 0.04], height: tall - 0.045, count: Math.round(wide * deep * 820), colours: fillings[design % fillings.length] })
}

/** Line of an arch on the long side of a tub */
function addArch({ spot, middle, side, deep, tall }: { spot: Spot; middle: number; side: number; deep: number; tall: number }) {
  const path = Array.from({ length: 13 }, (_, i): Point3 => {
    const turn = (i / 12) * Math.PI
    const y = Math.sin(turn) * (tall - 0.22) + 0.02
    return [middle - Math.cos(turn) * 0.4, y, side * (deep - 0.069 + ((y + 0.05) * 0.07) / (tall + 0.05))]
  })
  spot.tube({ material: 'plinth', path, radii: path.map(() => 0.006), sides: 4, colour: groove })
}

/** Pay station for parking: a dark pillar with a slanted screen */
function addParkingTerminal({ spot }: { spot: Spot }) {
  spot.box({ material: 'metal', min: [-0.19, -0.1, -0.13], max: [0.19, 1.3, 0.13], colour: box })
  spot.slab({ material: 'metal', outline: [[-0.19, 1.3], [0.19, 1.3], [0.19, 1.62], [-0.19, 1.62]], from: -0.13, to: 0.02, colour: box })
  spot.quad({ material: 'metal', corners: [[-0.19, 1.3, 0.13], [0.19, 1.3, 0.13], [0.19, 1.62, 0.02], [-0.19, 1.62, 0.02]], colour: box })
  spot.quad({ material: 'metal', corners: [[-0.12, 1.38, 0.108], [0.12, 1.38, 0.108], [0.12, 1.56, 0.046], [-0.12, 1.56, 0.046]], colour: screen })
  spot.box({ material: 'metal', min: [-0.195, 0.9, -0.135], max: [0.195, 0.97, 0.135], colour: paint })
  spot.box({ material: 'metal', min: [-0.195, 0.84, -0.135], max: [0.195, 0.88, 0.135], colour: warning })
}

/** Black box for litter at a wall, open below its lid */
function addSquareBin({ spot }: { spot: Spot }) {
  spot.box({ material: 'metal', min: [-0.2, 0.05, -0.2], max: [0.2, 0.74, 0.2], colour: iron })
  for (const u of [-0.18, 0.18]) for (const w of [-0.18, 0.18]) spot.box({ material: 'metal', min: [u - 0.02, -0.05, w - 0.02], max: [u + 0.02, 0.92, w + 0.02], colour: iron })
  spot.box({ material: 'metal', min: [-0.22, 0.9, -0.22], max: [0.22, 0.94, 0.22], colour: iron })
}

/** Grey mast of a telephone network, higher than the lamps, with boxes at its top and a cabinet halfway */
function addAntennaMast({ spot }: { spot: Spot }) {
  spot.turned({ material: 'metal', at: [0, 0], profile: [[-0.1, 0.2], [0.5, 0.2], [0.52, 0.13], [6, 0.115], [11.6, 0.085], [11.62, 0.003]], sides: 14, colour: mast })
  for (const [turn, y] of [[0, 9.3], [2.1, 9.3], [4.2, 9.3], [1, 7.6], [3.6, 7.6]]) {
    const [s, c] = [Math.sin(turn) * 0.3, Math.cos(turn) * 0.3]
    addBar({ spot, from: [s, y, c], to: [s, y + 1.25, c], across: [c / 0.3, 0, -s / 0.3], wide: 0.24, thick: 0.13, colour: mast })
    addBar({ spot, from: [0, y + 0.6, 0], to: [s, y + 0.6, c], across: [0, 1, 0], wide: 0.06, thick: 0.05, colour: mast })
  }
  spot.box({ material: 'metal', min: [-0.22, 3.4, 0.1], max: [0.22, 4.3, 0.36], colour: mast })
}

/** Made tree for the lights of the street: bare limbs rise from a cage of upright rods */
function addTrunkCage({ spot }: { spot: Spot }) {
  for (let i = 0; i < 18; i++) {
    const [s, c] = [Math.sin((i / 18) * Math.PI * 2), Math.cos((i / 18) * Math.PI * 2)]
    spot.tube({ material: 'metal', path: [[s * 0.42, 0, c * 0.42], [s * 0.4, 1.5, c * 0.4], [s * 0.47, 2.15, c * 0.47]], radii: [0.008, 0.008, 0.008], sides: 4, colour: iron })
  }
  for (const y of [0.25, 1.1, 1.95]) spot.tube({ material: 'metal', path: Array.from({ length: 19 }, (_, i): Point3 => [Math.sin((i / 18) * Math.PI * 2) * 0.43, y, Math.cos((i / 18) * Math.PI * 2) * 0.43]), radii: Array.from({ length: 19 }, () => 0.01), sides: 4, colour: iron })
  for (let i = 0; i < 6; i++) {
    const turn = (i / 6) * Math.PI * 2 + share(i) * 0.5
    const [s, c] = [Math.sin(turn), Math.cos(turn)]
    spot.tube({ material: 'stone', path: [[s * 0.16, -0.05, c * 0.16], [s * 0.15, 1.2, c * 0.15], [s * 0.22, 2.2, c * 0.22]], radii: [0.09, 0.075, 0.07], sides: 7, colour: bareLimb })
    addLimb({ spot, from: [s * 0.22, 2.2, c * 0.22], turn, rise: i ? 0.75 + share(i * 7) * 0.35 : 1.4, length: 1.7 + share(i * 3) * 0.4, radius: 0.068, forks: 3, seed: i * 17 + 1 })
  }
}

/** Crooked limb that forks into thinner ones */
function addLimb({ spot, from: [u, y, w], turn, rise, length, radius, forks, seed }: { spot: Spot; from: Point3; turn: number; rise: number; length: number; radius: number; forks: number; seed: number }) {
  const bend = (share(seed) - 0.5) * 0.5
  const middle: Point3 = [u + Math.sin(turn + bend) * Math.cos(rise) * length * 0.5, y + Math.sin(rise) * length * 0.5, w + Math.cos(turn + bend) * Math.cos(rise) * length * 0.5]
  const end: Point3 = [middle[0] + Math.sin(turn - bend) * Math.cos(rise + 0.15) * length * 0.5, middle[1] + Math.sin(rise + 0.15) * length * 0.5, middle[2] + Math.cos(turn - bend) * Math.cos(rise + 0.15) * length * 0.5]
  spot.tube({ material: 'stone', path: [[u, y, w], middle, end], radii: [radius, radius * 0.8, radius * 0.62], sides: forks > 1 ? 6 : 4, colour: bareLimb })
  if (!forks) return
  for (const [k, from] of [end, end, middle].entries()) {
    const aside = (k === 1 ? -1 : 1) * (0.45 + share(seed + k * 0.7) * 0.5)
    addLimb({ spot, from, turn: turn + aside, rise: Math.min(rise + (share(seed + k * 1.3) - 0.45) * 0.6, 1.45), length: length * (0.55 + share(seed + k * 2.1) * 0.15), radius: radius * 0.58, forks: forks - 1, seed: seed * 3 + k + 1 })
  }
}

/** Long bed of granite slabs on edge, filled with bark; design is its length in decimetres, 1000 more with a reed mat round a young trunk in the middle. The trees are trees of the place */
function addGraniteBed({ spot, design }: { spot: Spot; design: number }) {
  const isBox = design >= 2000
  const half = ((design || 50) % 1000) / 20
  const [deep, tall, thick] = isBox ? [Math.min(half, 1.3), 1.2, 0.12] : [1.35, 0.72, 0.12]
  for (const side of [1, -1]) {
    spot.box({ material: 'plinth', min: [-half, -0.1, side > 0 ? deep - thick : -deep], max: [half, tall, side > 0 ? deep : -deep + thick], colour: granite })
    spot.box({ material: 'plinth', min: [side > 0 ? half - thick : -half, -0.1, -deep + thick], max: [side > 0 ? half : -half + thick, tall, deep - thick], colour: granite })
  }
  spot.quad({ material: 'hedge', corners: [[-half + thick, tall - 0.07, deep - thick], [half - thick, tall - 0.07, deep - thick], [half - thick, tall - 0.07, -deep + thick], [-half + thick, tall - 0.07, -deep + thick]], colour: earth })
  addFilling({ spot, half: [half - thick - 0.05, deep - thick - 0.05], height: tall - 0.06, count: Math.round(half * 420), colours: chips })
  if (design < 1000 || isBox) return
  for (let i = 0; i < 26; i++) {
    const turn = (i / 26) * Math.PI * 2
    const [u, w] = [Math.sin(turn) * 0.15, Math.cos(turn) * 0.15]
    spot.tube({ material: 'stone', path: [[u, tall - 0.1, w], [u * 0.9, tall + 1.9 + share(i) * 0.12, w * 0.9]], radii: [0.02, 0.016], sides: 5, colour: reed[i % reed.length] })
  }
}

/** Bench of concrete with short planks across its seat; the poster on its front comes from the sign data */
function addConcreteBench({ spot }: { spot: Spot }) {
  const end: [number, number][] = [[-1.38, 0], [1.38, 0], [1.38, 0.44], [1.33, 0.51], [1.24, 0.54], [-1.24, 0.54], [-1.33, 0.51], [-1.38, 0.44]]
  spot.slab({ material: 'plinth', outline: end, from: -0.34, to: 0.34, colour: concrete })
  for (let i = 0; i < 24; i++) spot.box({ material: 'deck', min: [-1.2 + i * 0.1, 0.53, -0.33], max: [-1.112 + i * 0.1, 0.575, 0.33], colour: plank })
}

/** Low seat without a back: weathered slats with open joints round a dark frame; design 1 is a wide ring with an opening in the middle */
function addSlatSeat({ spot, design }: { spot: Spot; design: number }) {
  if (design === 1) {
    for (const side of [1, -1]) {
      addSlatBlock({ spot, u: [-1.75, 1.75], w: side > 0 ? [0.4, 1] : [-1, -0.4] })
      addSlatBlock({ spot, u: side > 0 ? [1.1, 1.75] : [-1.75, -1.1], w: [-0.38, 0.38] })
    }
    return
  }
  addSlatBlock({ spot, u: [-1.45, 1.45], w: [-0.75, 0.75] })
}

/** Block of slats between the given edges */
function addSlatBlock({ spot, u: [left, right], w: [back, front] }: { spot: Spot; u: [number, number]; w: [number, number] }) {
  spot.box({ material: 'plinth', min: [left + 0.07, -0.05, back + 0.07], max: [right - 0.07, 0.39, front - 0.07], colour: iron })
  for (let i = 0; i < 4; i++) spot.box({ material: 'deck', min: [left + 0.02, 0.05 + i * 0.092, back + 0.02], max: [right - 0.02, 0.112 + i * 0.092, front - 0.02], colour: seatSlats[i % 2] })
  const count = Math.round((front - back) / 0.125)
  const step = (front - back) / count
  for (let i = 0; i < count; i++) spot.box({ material: 'deck', min: [left, 0.42, back + i * step], max: [right, 0.46, back + (i + 1) * step - 0.03], colour: seatSlats[i % 2] })
}

/** Low granite block at the end of a bed, to sit on; design 1 is a block of concrete with slanted black and yellow stripes that closes a bay */
function addGraniteStep({ spot, design }: { spot: Spot; design: number }) {
  if (design === 1) return addStripedBlock(spot)
  spot.box({ material: 'plinth', min: [-1.45, -0.1, -0.95], max: [1.45, 0.4, 0.95], colour: granite })
}

function addStripedBlock(spot: Spot) {
  const [half, deep, tall, slant] = [0.75, 0.25, 0.55, 0.14]
  spot.box({ material: 'plinth', min: [-half, -0.1, -deep], max: [half, tall, deep], colour: granite })
  const width = (half * 2 - slant) / 7
  for (let i = 0; i < 7; i++) {
    const [left, right] = [-half + i * width, -half + (i + 1) * width]
    for (const side of [1, -1]) spot.quad({ material: 'plinth', corners: [[side * (left + slant), 0, side * (deep + 0.004)], [side * (right + slant), 0, side * (deep + 0.004)], [side * right, tall, side * (deep + 0.004)], [side * left, tall, side * (deep + 0.004)]], colour: i % 2 ? warningYellow : iron })
  }
}

/** City map for walkers: a flat pillar with round corners on a black foot; its pictures come from the sign data */
function addMapStele({ spot, design }: { spot: Spot; design: number }) {
  if (design === 1) return addBikeTerminal(spot)
  spot.box({ material: 'metal', min: [-0.4, -0.05, -0.19], max: [0.4, 0.42, 0.19], colour: iron })
  const corner = (side: number) => [0, 1, 2, 3].map((i): [number, number] => [side * (0.25 + Math.cos((i / 3) * (Math.PI / 2)) * 0.1), 2.32 + Math.sin((i / 3) * (Math.PI / 2)) * 0.1])
  spot.slab({ material: 'metal', outline: [[-0.35, 0.42], [0.35, 0.42], ...corner(1), ...corner(-1).reverse()], from: -0.1, to: 0.1, colour: pale })
}

/** White terminal of the city bicycles on two feet, with a screen above and a panel below */
function addBikeTerminal(spot: Spot) {
  for (const u of [-0.3, 0.3]) spot.box({ material: 'metal', min: [u - 0.04, -0.05, -0.06], max: [u + 0.04, 0.24, 0.06], colour: steel })
  spot.box({ material: 'metal', min: [-0.42, 0.22, -0.11], max: [0.42, 2.02, 0.11], colour: white })
  for (const [low, high] of [[0.3, 0.98], [1.06, 1.94]]) spot.box({ material: 'metal', min: [-0.36, low, -0.114], max: [0.36, high, 0.114], colour: frost })
}

/** Steel post along a kerb with two rings of round holes below its top; design 1 is a soft black one with red bands on a round foot, design 2 a white one with orange bands */
function addRingPost({ spot, design }: { spot: Spot; design: number }) {
  if (design > 0) return addBandedPost({ spot, bands: design === 2 ? [white, warningOrange] : [iron, bandRed] })
  spot.turned({ material: 'metal', at: [0, 0], profile: [[-0.1, 0.055], [0.93, 0.055], [0.95, 0.045], [0.955, 0.002]], sides: 14, colour: steel })
  for (let i = 0; i < 20; i++) {
    const [turn, y] = [(Math.floor(i / 2) / 10) * Math.PI * 2, i % 2 ? 0.78 : 0.84]
    const [s, c] = [Math.sin(turn), Math.cos(turn)]
    const corner = (u: number, v: number): Point3 => [s * 0.0565 + c * u, y + v, c * 0.0565 - s * u]
    spot.quad({ material: 'metal', corners: [corner(-0.01, -0.012), corner(0.01, -0.012), corner(0.01, 0.012), corner(-0.01, 0.012)], colour: hole })
  }
}

function addBandedPost({ spot, bands }: { spot: Spot; bands: Color[] }) {
  spot.turned({ material: 'metal', at: [0, 0], profile: [[-0.05, 0.16], [0.02, 0.16], [0.05, 0.05]], sides: 14, colour: iron })
  for (let i = 0; i < 7; i++) {
    const y = 0.05 + i * 0.11
    spot.turned({ material: 'metal', at: [0, 0], profile: [[y, 0.036], [y + 0.11, 0.036], [y + 0.112, 0.002]], sides: 12, colour: bands[i % 2] })
  }
}

/** Square parasol of a terrace that hangs from a leaning post behind it. Out of season the cloth is folded; design 1 is dark and stays open all year */
function addSideParasol({ spot, design }: { spot: Spot; design: number }) {
  const { half, rim, top, valance } = shade
  spot.box({ material: 'plinth', min: [-0.45, -0.05, -2.35], max: [0.45, 0.08, -1.45], colour: darkGranite })
  spot.tube({ material: 'metal', path: [[0, 0, -1.9], [0, 2.3, -2.05], [0, 3.05, -1.75], [0, top + 0.22, 0], [0, top, 0]], radii: [0.05, 0.05, 0.045, 0.04, 0.03], sides: 8, colour: brown })
  for (const [s, c] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
    const at = ({ side, y, reach }: { side: number; y: number; reach: number }): Point3 => [(s + c * side) * reach, y, (c - s * side) * reach]
    const [left, right] = [-1, 1].map((side) => at({ side, y: rim, reach: half }))
    if (design === 1) {
      addBothFaces({ spot, corners: [left, right, at({ side: 1, y: top, reach: 0.04 }), at({ side: -1, y: top, reach: 0.04 })], colour: darkCloth })
      addBothFaces({ spot, corners: [[left[0], rim - valance, left[2]], [right[0], rim - valance, right[2]], right, left], colour: darkCloth })
      continue
    }
    spot.quad({ material: 'parasol', corners: [left, right, at({ side: 1, y: top, reach: 0.04 }), at({ side: -1, y: top, reach: 0.04 })], uv: inSeason, colour: cloth })
    spot.quad({ material: 'parasol', corners: [[left[0], rim - valance, left[2]], [right[0], rim - valance, right[2]], right, left], uv: inSeason, colour: cloth })
    spot.quad({ material: 'parasol', corners: [at({ side: -1, y: 1.15, reach: 0.17 }), at({ side: 1, y: 1.15, reach: 0.17 }), at({ side: 1, y: top, reach: 0.04 }), at({ side: -1, y: top, reach: 0.04 })], uv: outOfSeason, colour: cloth })
  }
}

function addBothFaces({ spot, corners: [a, b, c, d], colour }: { spot: Spot; corners: [Point3, Point3, Point3, Point3]; colour: Color }) {
  spot.quad({ material: 'plaster', corners: [a, b, c, d], colour })
  spot.quad({ material: 'plaster', corners: [b, a, d, c], colour })
}

/** Mast whose arm holds a second traffic light over the road, to the left of someone who faces it; design is the reach in decimetres, 1000 more adds the white plate and the green arrow */
function addSignalArm({ spot, design }: { spot: Spot; design: number }) {
  const reach = ((design % 1000) || 50) / 10
  if (design >= 1000) addArrowHead({ spot, at: [-reach, 5.66, 0], isPlated: true, top: 6.57 })
  spot.tube({ material: 'metal', path: [[0, -0.1, 0], [0, 5.5, 0], [-0.35, 5.85, 0], [-reach, 6, 0]], radii: [0.09, 0.075, 0.065, 0.05], sides: 10, colour: mast })
  spot.box({ material: 'metal', min: [-reach - 0.16, 5.5, -0.08], max: [-reach + 0.16, 6.5, 0.1], colour: iron })
  for (const [y, colour] of [[6.34, red], [6, hole], [5.66, hole]] satisfies [number, Color][]) spot.tube({ material: 'metal', path: [[-reach, y, 0.1], [-reach, y, 0.115], [-reach, y, 0.116]], radii: [0.11, 0.11, 0.001], sides: 14, colour })
}

/** What hangs on the post of a traffic light; design adds up 1 white plate behind the lights, 2 green arrow to the right, 4 back of the stop plate, 8 a low post of its own, 16 a high post with the backs of two road signs, 32 the high post of a direction board */
function addSignalPlates({ spot, design }: { spot: Spot; design: number }) {
  const [isPlated, hasArrow, hasStop, hasPost, hasBacks, hasMast] = [1, 2, 4, 8, 16, 32].map((bit) => (design & bit) > 0)
  if (hasPost) spot.tube({ material: 'metal', path: [[0, -0.2, 0], [0, 2.6, 0]], radii: [0.035, 0.035], sides: 8, colour: pale })
  if (hasMast) {
    spot.tube({ material: 'metal', path: [[0, -0.2, 0], [0, 2.2, 0], [0, 2.21, 0], [0, 5.7, 0]], radii: [0.075, 0.075, 0.05, 0.05], sides: 10, colour: mast })
    spot.box({ material: 'metal', min: [-0.95, 4.51, 0.045], max: [0.95, 5.79, 0.06], colour: pale })
  }
  if (hasStop) spot.box({ material: 'metal', min: [-0.48, 2.16, 0.14], max: [0.48, 2.44, 0.155], colour: pale })
  if (hasBacks) {
    spot.tube({ material: 'metal', path: [[0, -0.2, 0], [0, 4, 0]], radii: [0.03, 0.03], sides: 8, colour: pale })
    for (const [half, low, high] of [[0.35, 3.33, 4.03], [0.32, 3.04, 3.31]]) spot.box({ material: 'metal', min: [-half, low, 0.032], max: [half, high, 0.042], colour: pale })
  }
  if (hasArrow) return addArrowHead({ spot, at: [0, 2.66, 0.1], isPlated, top: 3.49 })
  if (isPlated) spot.box({ material: 'metal', min: [-0.23, 2.43, 0.055], max: [0.23, 3.49, 0.075], colour: frost })
}

/** Head with a green arrow to the right of the lowest light, whose middle is given, and the white plate behind them all */
function addArrowHead({ spot, at: [u, y, w], isPlated, top }: { spot: Spot; at: Point3; isPlated: boolean; top: number }) {
  if (isPlated) {
    spot.box({ material: 'metal', min: [u - 0.23, y - 0.23, w - 0.045], max: [u + 0.23, top, w - 0.025], colour: frost })
    spot.box({ material: 'metal', min: [u + 0.23, y - 0.23, w - 0.045], max: [u + 0.56, y + 0.23, w - 0.025], colour: frost })
  }
  spot.box({ material: 'metal', min: [u + 0.17, y - 0.16, w - 0.02], max: [u + 0.49, y + 0.16, w + 0.12], colour: iron })
  const front = w + 0.126
  spot.quad({ material: 'glow', corners: [[u + 0.22, y - 0.025, front], [u + 0.35, y - 0.025, front], [u + 0.35, y + 0.025, front], [u + 0.22, y + 0.025, front]], colour: arrowGreen })
  spot.quad({ material: 'glow', corners: [[u + 0.34, y - 0.09, front], [u + 0.45, y, front], [u + 0.45, y, front], [u + 0.34, y + 0.09, front]], colour: arrowGreen })
}

/** Slim conifer in a dark square tub, as they part a terrace from the pavement */
function addFirTub({ spot }: { spot: Spot }) {
  const [half, tall, rows, sides] = [0.24, 0.5, 9, 7]
  spot.box({ material: 'plaster', min: [-half, -0.05, -half], max: [half, tall, half], colour: iron })
  spot.turned({ material: 'hedge', at: [0, 0], profile: [[tall, 0.2], [tall + 0.35, 0.22], [tall + 1.45, 0.02]], sides: 8, colour: needles[2] })
  for (let row = 0; row < rows; row++) {
    const [y, reach] = [tall + 0.08 + row * 0.165, 0.34 - row * 0.032]
    for (let i = 0; i < sides; i++) {
      const turn = ((i + (row % 2) / 2) / sides) * Math.PI * 2
      const [c, s, side] = [Math.cos(turn), Math.sin(turn), reach * 0.55]
      spot.quad({ material: 'hedge', corners: [[c * reach + s * side, y, s * reach - c * side], [c * reach - s * side, y, s * reach + c * side], [c * 0.03 - s * 0.03, y + 0.34, s * 0.03 + c * 0.03], [c * 0.03 + s * 0.03, y + 0.34, s * 0.03 - c * 0.03]], uv: evergreen, colour: needles[(row + i) % needles.length] })
    }
  }
}

/** Orange post with white bands on a rubber foot; a chain hangs from it to the next one 2.4 m to its right when design is 1 */
function addChainPost({ spot, design }: { spot: Spot; design: number }) {
  if (design > 1) return addDarkPost({ spot, hasChain: design === 3 })
  spot.turned({ material: 'metal', at: [0, 0], profile: [[-0.02, 0.2], [0.05, 0.19], [0.08, 0.05], [0.08, 0.001]], sides: 14, colour: iron })
  for (const [from, to, colour] of [[0.06, 0.34, orange], [0.34, 0.42, white], [0.42, 0.52, orange], [0.52, 0.6, white], [0.6, 0.76, orange]] satisfies [number, number, Color][]) spot.turned({ material: 'metal', at: [0, 0], profile: [[from, 0.045], [to, 0.042], [to, 0.001]], sides: 10, colour })
  if (design !== 1) return
  for (let i = 0; i < 12; i++) spot.tube({ material: 'metal', path: [chainAt(i / 12), chainAt((i + 1) / 12)], radii: [0.011, 0.011], sides: 4, colour: i % 4 < 2 ? red : white })
}

/** Thick dark post with a round top, with or without a chain to the wall */
function addDarkPost({ spot, hasChain }: { spot: Spot; hasChain: boolean }) {
  spot.turned({ material: 'metal', at: [0, 0], profile: [[-0.05, 0.2], [0.78, 0.2], [0.9, 0.17], [0.98, 0.1], [1.01, 0.001]], sides: 16, colour: iron })
  if (!hasChain) return
  for (let i = 0; i < 12; i++) spot.tube({ material: 'metal', path: [chainAt(i / 12), chainAt((i + 1) / 12)], radii: [0.012, 0.012], sides: 4, colour: iron })
}

function chainAt(at: number): Point3 {
  return [at * 2.4, 0.74 - 0.9 * at * (1 - at), 0]
}

/** One bay of the strings with tinsel over a street: they run along it for 12 m and hang on a wire from wall to wall; design is the width of the street in decimetres */
function addLightStrings({ spot, design }: { spot: Spot; design: number }) {
  const [half, top, length, strings, tufts] = [(design || 170) / 20, 9.6, 12, 11, 34]
  spot.tube({ material: 'metal', path: [[-half, top + 0.5, 0], [-half * 0.5, top + 0.12, 0], [0, top, 0], [half * 0.5, top + 0.12, 0], [half, top + 0.5, 0]], radii: [0.008, 0.008, 0.008, 0.008, 0.008], sides: 4, colour: wire })
  for (let n = 0; n < strings; n++) {
    const u = ((n + 0.5) / strings - 0.5) * half * 1.7
    const low = 0.15 + share(n + spot.origin.z) * 0.15
    spot.tube({ material: 'metal', path: [0, 1, 2, 3, 4, 5, 6].map((i): Point3 => [u, top - sagAt(i / 6) * low, (i / 6) * length]), radii: [0.006, 0.006, 0.006, 0.006, 0.006, 0.006, 0.006], sides: 3, colour: wire })
    for (let i = 0; i < tufts; i++) addTinsel({ spot, at: [u, top - sagAt((i + 0.5) / tufts) * low - 0.05, ((i + 0.5) / tufts) * length], seed: i + n * 31 + spot.origin.z })
    if (n % 3 !== 1) continue
    const along = 0.25 + share(n * 3 + spot.origin.z) * 0.5
    addGlobe({ spot, at: [u, top - sagAt(along) * low - 0.3, along * length], colour: globes[n % globes.length] })
  }
}

/** Loose bundle of foil leaves */
function addTinsel({ spot, at: [u, y, w], seed }: { spot: Spot; at: Point3; seed: number }) {
  for (let k = 0; k < 3; k++) {
    const turn = share(seed + k * 0.37) * Math.PI
    const [c, s, r] = [Math.cos(turn) * 0.085, Math.sin(turn) * 0.085, 0.05 + share(seed + k * 0.61) * 0.05]
    const colour = tinsel[(k + Math.floor(share(seed) * 3)) % tinsel.length]
    spot.quad({ material: 'hedge', corners: [[u - c, y - r, w - s], [u + s, y - r * 0.4, w - c], [u + c, y + r, w + s], [u - s, y + r * 0.4, w + c]], uv: evergreen, colour })
  }
}

/** Ball of coloured foil under a string */
function addGlobe({ spot, at: [u, y, w], colour }: { spot: Spot; at: Point3; colour: Color }) {
  const profile = [[-0.2, 0.01], [-0.14, 0.15], [0, 0.2], [0.14, 0.15], [0.2, 0.01]]
  spot.turned({ material: 'metal', at: [u, w], profile: profile.map(([high, radius]): [number, number] => [y + high, radius]), sides: 9, colour })
}

function sagAt(share: number) {
  return share * (1 - share) * 4
}

/** Loose leaves or bark that lie in a tub */
function addFilling({ spot, half: [wide, deep], height, count, colours }: { spot: Spot; half: [number, number]; height: number; count: number; colours: Color[] }) {
  for (let i = 0; i < count; i++) {
    const [u, w, turn] = [(share(i) - 0.5) * 2 * wide, (share(i + 0.37) - 0.5) * 2 * deep, share(i + 0.71) * 6.28]
    const [c, s, y] = [Math.cos(turn) * 0.05, Math.sin(turn) * 0.05, height + share(i + 0.13) * 0.07]
    spot.quad({ material: 'hedge', corners: [[u - c, y, w - s], [u + s, y + 0.012, w - c], [u + c, y + 0.02, w + s], [u - s, y + 0.006, w + c]], uv: evergreen, colour: colours[i % colours.length] })
  }
}

/** Square rings of the given height and half width on top of each other */
function addSquareTower({ spot, rows, colour }: { spot: Spot; rows: [number, number][]; colour: Color }) {
  rows.slice(1).forEach(([top, narrow], i) => {
    const [low, wide] = rows[i]
    for (const [s, c] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const corner = (side: number, y: number, half: number): Point3 => [(s + c * side) * half, y, (c - s * side) * half]
      spot.quad({ material: 'plinth', corners: [corner(-1, low, wide), corner(1, low, wide), corner(1, top, narrow), corner(-1, top, narrow)], colour })
    }
  })
}

/** Repeatable value from 0 to 1 */
function share(seed: number) {
  const value = Math.sin(seed * 12.9898 + 4.1) * 43758.5453
  return value - Math.floor(value)
}
