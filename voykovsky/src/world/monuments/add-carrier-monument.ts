import { Color } from 'three/webgpu'
import type { Point3, Spot } from '../street/spot'
import { addPaintedNumber } from './add-painted-number'

const green = new Color('#4b5339')
const lightGreen = new Color('#5a6245')
const track = new Color('#4a463f')
const rubber = new Color('#262726')
const dark = new Color('#1b1d1b')
const white = new Color('#dcdcd2')
const lens = new Color('#aab0ae')
const concrete = new Color('#b3afa4')

/** Half width of the hull between the tracks and of the whole vehicle */
const [inner, outer] = [0.95, 1.31]
const wheels = [-1.52, -0.78, -0.04, 0.7, 1.44]
const wheelRadius = 0.29
/** Middle line of a track: place along and height */
const loop: [number, number][] = [[1.52, 0.04], [2.22, 0.5], [2.3, 0.66], [2.2, 0.82], [2, 0.86], [-2.1, 0.86], [-2.32, 0.78], [-2.36, 0.6], [-2.2, 0.42], [-1.6, 0.04]]
/** Side view of the armour above the tracks */
const hull: [number, number][] = [[2.62, 0.95], [1.35, 1.3], [-2.45, 1.36], [-2.62, 1.2], [-2.62, 0.9]]
const belly: [number, number][] = [[2.62, 0.95], [-2.62, 0.92], [-2.45, 0.4], [1.75, 0.38]]

/** Light airborne fighting vehicle with the number 045 on a flat slab; commons 194365861. It stands along the spot with its bow to the right */
export function addCarrierMonument(spot: Spot) {
  spot.box({ material: 'wornConcrete', min: [-3.2, -0.3, -1.8], max: [3.2, 0.02, 1.8], colour: concrete })
  spot.slab({ material: 'metal', outline: hull.toReversed(), from: -outer, to: outer, colour: green })
  spot.slab({ material: 'metal', outline: belly.toReversed(), from: -inner, to: inner, colour: green })
  for (const side of [-1, 1]) addRunningGear({ spot, side })
  addTurret(spot)
  addFittings(spot)
  addPaintedNumber({ spot, text: '045', height: 0.27, stroke: 0.055, colour: white, place: (right, up) => [-0.35 + right, 0.99 + up, outer + 0.012] })
  addPaintedNumber({ spot, text: '045', height: 0.27, stroke: 0.055, colour: white, place: (right, up) => [0.35 - right, 0.99 + up, -outer - 0.012] })
}

function addRunningGear({ spot, side }: { spot: Spot; side: number }) {
  const middle = side * (inner + outer) * 0.5
  for (const at of wheels) addDisc({ spot, at: [at, 0.05 + wheelRadius, middle], radius: wheelRadius, half: 0.12, tyre: rubber })
  addDisc({ spot, at: [2.05, 0.64, middle], radius: 0.2, half: 0.1, tyre: green })
  addDisc({ spot, at: [-2.12, 0.6, middle], radius: 0.23, half: 0.1, tyre: green })
  for (const at of [-1.2, -0.4, 0.4, 1.2]) addDisc({ spot, at: [at, 0.78, middle], radius: 0.08, half: 0.1, tyre: rubber })
  loop.forEach(([u0, y0], i) => {
    const [u1, y1] = loop[(i + 1) % loop.length]
    const length = Math.hypot(u1 - u0, y1 - y0)
    const links = Math.max(Math.round(length / 0.125), 1)
    for (let k = 0; k < links; k++) addLink({ spot, from: [u0 + ((u1 - u0) * k) / links, y0 + ((y1 - y0) * k) / links], to: [u0 + ((u1 - u0) * (k + 0.86)) / links, y0 + ((y1 - y0) * (k + 0.86)) / links], middle })
  })
  // the wave board of the hull reaches over the track
  spot.box({ material: 'metal', min: [-2.55, 0.92, Math.min(side * inner, side * (outer + 0.02))], max: [2.4, 0.96, Math.max(side * inner, side * (outer + 0.02))], colour: lightGreen })
}

/** One plate of the track, a little thicker than the gap to the next one */
function addLink({ spot, from: [a, b], to: [c, d], middle }: { spot: Spot; from: [number, number]; to: [number, number]; middle: number }) {
  const length = Math.hypot(c - a, d - b)
  const [x, y] = [(-(d - b) / length) * 0.022, ((c - a) / length) * 0.022]
  spot.slab({ material: 'metal', outline: [[a + x, b + y], [a - x, b - y], [c - x, d - y], [c + x, d + y]], from: middle - 0.15, to: middle + 0.15, colour: track })
}

function addDisc({ spot, at: [u, y, w], radius, half, tyre }: { spot: Spot; at: Point3; radius: number; half: number; tyre: Color }) {
  const across = (offsets: number[], radii: number[], colour: Color) => spot.tube({ material: 'metal', path: offsets.map((offset): Point3 => [u, y, w + offset]), radii, sides: 18, colour })
  across([-half, -half + 0.001, half - 0.001, half], [radius * 0.7, radius, radius, radius * 0.7], tyre)
  across([-half * 1.02, -half + 0.03, half - 0.03, half * 1.02], [radius * 0.72, radius * 0.45, radius * 0.45, radius * 0.72], green)
  across([-half - 0.03, -half - 0.029, half + 0.029, half + 0.03], [0.001, radius * 0.25, radius * 0.25, 0.001], lightGreen)
}

/** Low cone with the short gun, its machine gun and the hatch */
function addTurret(spot: Spot) {
  spot.turned({ material: 'metal', at: [0.25, 0], profile: [[1.3, 0.86], [1.38, 0.84], [1.66, 0.6], [1.7, 0.5], [1.71, 0.01]], sides: 24, colour: green })
  spot.turned({ material: 'metal', at: [0, 0], profile: [[1.68, 0.3], [1.76, 0.29], [1.78, 0.01]], sides: 16, colour: lightGreen })
  spot.turned({ material: 'metal', at: [0.25, 0.42], profile: [[1.6, 0.1], [1.82, 0.1], [1.84, 0.01]], sides: 10, colour: green })
  spot.tube({ material: 'metal', path: [[0.75, 1.52, 0], [1.25, 1.6, 0], [1.26, 1.6, 0], [2.55, 1.86, 0], [2.56, 1.86, 0]], radii: [0.17, 0.13, 0.06, 0.055, 0.03], sides: 12, colour: green })
  spot.tube({ material: 'metal', path: [[0.95, 1.6, -0.2], [1.45, 1.7, -0.2]], radii: [0.022, 0.022], sides: 6, colour: dark })
  spot.tube({ material: 'metal', path: [[-0.4, 1.6, 0.3], [-0.42, 2.9, 0.3]], radii: [0.012, 0.005], sides: 5, colour: dark })
}

function addFittings(spot: Spot) {
  for (const side of [-1, 1]) {
    // lamp and hook at the bow, hatches on the deck, exhaust and lamps at the stern
    spot.tube({ material: 'metal', path: [[1.9, 1.28, side * 0.85], [2.02, 1.27, side * 0.85], [2.021, 1.27, side * 0.85]], radii: [0.09, 0.1, 0.001], sides: 12, colour: lens })
    spot.box({ material: 'metal', min: [2.35, 0.82, side * 0.5 - 0.04], max: [2.68, 0.92, side * 0.5 + 0.04], colour: dark })
    spot.turned({ material: 'metal', at: [1.15, side * 0.45], profile: [[1.3, 0.24], [1.38, 0.23], [1.39, 0.01]], sides: 14, colour: lightGreen })
    spot.box({ material: 'metal', min: [-2.67, 1, side * 0.95 - 0.07], max: [-2.6, 1.1, side * 0.95 + 0.07], colour: new Color('#7a2c22') })
    spot.tube({ material: 'metal', path: [[-2.2, 1.42, side * 1.12], [0.7, 1.4, side * 1.12]], radii: [0.018, 0.018], sides: 5, colour: lightGreen })
  }
  for (const at of [-2.2, -1.75]) spot.box({ material: 'metal', min: [at, 1.34, -0.62], max: [at + 0.36, 1.41, 0.62], colour: lightGreen })
  for (let i = 0; i < 6; i++) spot.box({ material: 'metal', min: [-2.15 + i * 0.12, 1.41, -0.5], max: [-2.11 + i * 0.12, 1.43, 0.5], colour: dark })
  spot.box({ material: 'metal', min: [-1.3, 1.34, -0.55], max: [-0.75, 1.42, 0.55], colour: green })
}
