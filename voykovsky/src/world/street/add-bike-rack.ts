import { Color } from 'three/webgpu'
import type { Point3, Spot } from './spot'

const steel = new Color('#8d9395')
const rubber = new Color('#1b1b1b')
const chrome = new Color('#a3a7a8')
const saddle = new Color('#2a211b')
const frames = ['#20402f', '#7c2422', '#2a4568', '#202224', '#c9c4b4', '#8a5a1e'].map((colour) => new Color(colour))
/** Metres between the hoops, radius and half distance of the wheels */
const pitch = 0.8
const wheel = 0.345
const base = 0.54
const spokes = 14
const tyrePieces = 24

/** Place of one bicycle beside its hoop; it leans and its front wheel is turned a little */
interface Bike { spot: Spot; u: number; w: number; way: number; lean: number; colour: Color; isLady: boolean; hasBasket: boolean }

/** Steel hoops in a row with bicycles beside them; design is their number, at most two per hoop */
export function addBikeRack({ spot, design }: { spot: Spot; design: number }) {
  const hoops = [-1.5, -0.5, 0.5, 1.5].map((k) => k * pitch)
  for (const u of hoops) spot.tube({ material: 'metal', path: [[u, -0.1, -0.36], [u, 0.66, -0.36], [u, 0.76, -0.33], [u, 0.8, -0.24], [u, 0.8, 0.24], [u, 0.76, 0.33], [u, 0.66, 0.36], [u, -0.1, 0.36]], radii: Array.from({ length: 8 }, () => 0.024), sides: 8, colour: steel })
  const seed = Math.abs(Math.round(spot.origin.x * 3 + spot.origin.z * 7))
  for (let i = 0; i < Math.min(design, hoops.length * 2); i++) {
    const side = i % 2 ? -1 : 1
    const place = (i * 3 + seed) % hoops.length
    const u = hoops[(place + Math.floor(i / hoops.length)) % hoops.length] + side * 0.12
    addBike({ spot, u, w: ((i * 5 + seed) % 7) * 0.04 - 0.12, way: (i + seed) % 3 ? 1 : -1, lean: side * 0.06, colour: frames[(i * 5 + seed) % frames.length], isLady: (i + seed) % 2 === 0, hasBasket: (i + seed) % 3 === 0 })
  }
}

function addBike(bike: Bike) {
  const { spot, colour, isLady, hasBasket } = bike
  const [rear, front, crank]: [number, number][] = [[-base, wheel], [base, wheel], [-0.09, 0.29]]
  const [seatTop, headTop, headLow]: [number, number][] = [[-0.25, 0.78], [0.31, 0.86], [0.36, 0.68]]
  addWheel({ bike, at: rear })
  addWheel({ bike, at: front })
  const pipes: [number, number][][] = [[headLow, crank], [crank, seatTop], isLady ? [headTop, [0.1, 0.56], [-0.13, 0.46]] : [headTop, [-0.235, 0.74]], [headTop, headLow]]
  for (const pipe of pipes) spot.tube({ material: 'metal', path: pipe.map((p) => put({ bike, p })), radii: pipe.map(() => 0.016), sides: 6, colour })
  for (const side of [-0.055, 0.055]) {
    for (const pipe of [[crank, rear], [[-0.235, 0.72], rear]] satisfies [number, number][][]) spot.tube({ material: 'metal', path: pipe.map((p, i) => put({ bike, p, aside: i ? side : side * 0.4 })), radii: [0.009, 0.009], sides: 5, colour })
    spot.tube({ material: 'metal', path: [put({ bike, p: [0.37, 0.66], aside: side * 0.7 }), put({ bike, p: [0.46, 0.45], aside: side }), put({ bike, p: front, aside: side })], radii: [0.013, 0.011, 0.009], sides: 5, colour })
    // pedals stand opposite each other
    const down = side > 0 ? 1 : -1
    spot.tube({ material: 'metal', path: [put({ bike, p: crank, aside: side }), put({ bike, p: [-0.09 + down * 0.08, 0.29 - down * 0.14], aside: side * 1.5 })], radii: [0.01, 0.009], sides: 4, colour: chrome })
    spot.tube({ material: 'metal', path: [put({ bike, p: [-0.09 + down * 0.08, 0.29 - down * 0.14], aside: side * 1.5 }), put({ bike, p: [-0.09 + down * 0.08, 0.29 - down * 0.14], aside: side * 3.2 })], radii: [0.026, 0.026], sides: 4, colour: rubber })
  }
  spot.tube({ material: 'metal', path: Array.from({ length: 11 }, (_, i) => put({ bike, p: [-0.09 + Math.sin((i / 10) * Math.PI * 2) * 0.09, 0.29 + Math.cos((i / 10) * Math.PI * 2) * 0.09], aside: 0.05 })), radii: Array.from({ length: 11 }, () => 0.008), sides: 4, colour: chrome })
  spot.tube({ material: 'metal', path: [put({ bike, p: seatTop }), put({ bike, p: [-0.28, 0.9] })], radii: [0.012, 0.012], sides: 6, colour: chrome })
  spot.tube({ material: 'metal', path: [[-0.41, 0.925], [-0.36, 0.935], [-0.28, 0.925], [-0.16, 0.92], [-0.13, 0.915]].map(([s, y]) => put({ bike, p: [s, y] })), radii: [0.03, 0.075, 0.06, 0.022, 0.006], sides: 8, colour: saddle })
  spot.tube({ material: 'metal', path: [put({ bike, p: headTop }), put({ bike, p: [0.29, 0.99] })], radii: [0.013, 0.013], sides: 6, colour: chrome })
  for (const side of [-1, 1]) {
    spot.tube({ material: 'metal', path: [[0.29, 0.99, 0], [0.31, 1.01, 0.12], [0.27, 1.02, 0.24], [0.2, 1, 0.28]].map(([s, y, t]) => put({ bike, p: [s, y], aside: side * t })), radii: [0.011, 0.011, 0.011, 0.011], sides: 6, colour: chrome })
    spot.tube({ material: 'metal', path: [put({ bike, p: [0.23, 1.01], aside: side * 0.27 }), put({ bike, p: [0.12, 0.985], aside: side * 0.29 })], radii: [0.017, 0.016], sides: 6, colour: rubber })
  }
  addGuards({ bike, at: rear, from: -0.2, to: 2.9 })
  addGuards({ bike, at: front, from: -0.6, to: 2.1 })
  for (const side of [-0.06, 0, 0.06]) spot.tube({ material: 'metal', path: [put({ bike, p: [-0.28, 0.73], aside: side }), put({ bike, p: [-0.76, 0.74], aside: side })], radii: [0.006, 0.006], sides: 4, colour: chrome })
  spot.tube({ material: 'metal', path: [put({ bike, p: [-0.7, 0.735], aside: 0.06 }), put({ bike, p: rear, aside: 0.07 })], radii: [0.006, 0.006], sides: 4, colour: chrome })
  spot.tube({ material: 'metal', path: [put({ bike, p: [0.37, 0.83] }), put({ bike, p: [0.45, 0.83] })], radii: [0.02, 0.042], sides: 8, colour: chrome })
  if (hasBasket) addBasket(bike)
}

function addWheel({ bike, at: [s, y] }: { bike: Bike; at: [number, number] }) {
  const ring = (radius: number, thick: number, sides: number, colour: Color) => bike.spot.tube({ material: 'metal', path: Array.from({ length: tyrePieces + 1 }, (_, i) => onWheel({ bike, s, y, radius, turn: i / tyrePieces })), radii: Array.from({ length: tyrePieces + 1 }, () => thick), sides, colour })
  ring(wheel - 0.02, 0.02, 6, rubber)
  ring(wheel - 0.045, 0.009, 4, chrome)
  bike.spot.tube({ material: 'metal', path: [put({ bike, p: [s, y], aside: -0.045 }), put({ bike, p: [s, y], aside: 0.045 })], radii: [0.018, 0.018], sides: 6, colour: chrome })
  for (let i = 0; i < spokes; i++) bike.spot.tube({ material: 'metal', path: [put({ bike, p: [s, y], aside: i % 2 ? 0.03 : -0.03 }), onWheel({ bike, s, y, radius: wheel - 0.05, turn: i / spokes })], radii: [0.0018, 0.0018], sides: 3, colour: chrome })
}

/** Curved sheet over a wheel, angles from straight ahead over the top to the back */
function addGuards({ bike, at: [s, y], from, to }: { bike: Bike; at: [number, number]; from: number; to: number }) {
  const rows = [-0.027, 0.027].map((aside) => Array.from({ length: 13 }, (_, i): Point3 => {
    const angle = Math.max(from, 0.35) + ((to - Math.max(from, 0.35)) * i) / 12
    return put({ bike, p: [s + Math.cos(angle) * (wheel + 0.022), y + Math.sin(angle) * (wheel + 0.022)], aside })
  }))
  bike.spot.skin({ material: 'metal', points: rows, colour: bike.colour })
}

function addBasket(bike: Bike) {
  const [near, far, low, high, half] = [0.44, 0.7, 0.72, 0.95, 0.16]
  const corner = ([s, y, t]: Point3) => put({ bike, p: [s, y], aside: t })
  for (const y of [low, (low + high) / 2, high]) addWire({ bike, points: [[near, y, -half], [far, y, -half], [far, y, half], [near, y, half], [near, y, -half]] })
  for (const t of [-half, -0.08, 0, 0.08, half]) addWire({ bike, points: [[near, high, t], [near, low, t], [far, low, t], [far, high, t]] })
  for (const s of [0.52, 0.61]) addWire({ bike, points: [[s, high, -half], [s, low, -half], [s, low, half], [s, high, half]] })
  bike.spot.tube({ material: 'metal', path: [corner([0.32, 0.8, 0]), corner([near, 0.75, 0])], radii: [0.008, 0.008], sides: 4, colour: chrome })
}

/** Wire of the basket */
function addWire({ bike, points }: { bike: Bike; points: Point3[] }) {
  bike.spot.tube({ material: 'metal', path: points.map(([s, y, t]) => put({ bike, p: [s, y], aside: t })), radii: points.map(() => 0.004), sides: 4, colour: chrome })
}

function onWheel({ bike, s, y, radius, turn }: { bike: Bike; s: number; y: number; radius: number; turn: number }) {
  return put({ bike, p: [s + Math.cos(turn * Math.PI * 2) * radius, y + Math.sin(turn * Math.PI * 2) * radius] })
}

/** From metres along the bicycle, up and aside to metres of the rack */
function put({ bike: { u, w, way, lean }, p: [s, y], aside = 0 }: { bike: Bike; p: readonly number[]; aside?: number }): Point3 {
  return [u + (aside + y * lean) * way, y - aside * lean, w + s * way]
}
