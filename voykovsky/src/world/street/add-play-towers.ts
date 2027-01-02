import { Color } from 'three/webgpu'
import type { Point3, Spot } from './spot'

/** Metres to the right of the middle, out of the front, and the height of the eaves */
interface Tower { u: number; w: number; eaves: number }

const wood = new Color('#8a7150')
const roofRed = new Color('#c03a42')
const red = new Color('#c2342c')
const blue = new Color('#2c4f9c')
const orange = new Color('#dd9320')
const steel = new Color('#b4b8ba')
const rubber = new Color('#2b2d2e')
const green = new Color('#2f7a4c')
const towers: Tower[] = [{ u: -3, w: 0, eaves: 2.75 }, { u: -0.8, w: 0, eaves: 2.8 }, { u: 0.3, w: -1.9, eaves: 2.8 }, { u: 1.9, w: 0, eaves: 3.1 }]
/** Half the distance between the posts of a tower */
const half = 0.5
const floor = 1.25

/** Wooden towers with red roofs, a slide, arched bridges and climbing bars, photos 4659504927398986 and 2854474801531659 */
export function addPlayTowers(spot: Spot) {
  for (const tower of towers) addTower({ spot, tower })
  addSlide({ spot, u: 1.05 })
  addBridge({ spot, from: [-2.5, floor, 0], to: [-1.3, floor, 0] })
  addBridge({ spot, from: [-0.3, floor, 0], to: [1.4, floor, 0] })
  addRingPanel(spot)
  addBars(spot)
  spot.tube({ material: 'metal', path: [[-4.6, 0, 0.3], [-4.45, 0.7, 0.3], [-4.05, 1.25, 0.3], [-3.5, 1.45, 0.3]], radii: [0.025, 0.025, 0.025, 0.025], sides: 5, colour: green })
  spot.tube({ material: 'metal', path: [[-4.6, 0, -0.3], [-4.45, 0.7, -0.3], [-4.05, 1.25, -0.3], [-3.5, 1.45, -0.3]], radii: [0.025, 0.025, 0.025, 0.025], sides: 5, colour: green })
}

function addTower({ spot, tower: { u, w, eaves } }: { spot: Spot; tower: Tower }) {
  for (const a of [-half, half]) for (const b of [-half, half]) spot.box({ material: 'metal', min: [u + a - 0.05, -0.3, w + b - 0.05], max: [u + a + 0.05, eaves + 0.04, w + b + 0.05], colour: wood })
  spot.box({ material: 'metal', min: [u - half, floor - 0.06, w - half], max: [u + half, floor, w + half], colour: rubber })
  for (const b of [-half, half]) for (const y of [0.45, 0.8]) spot.tube({ material: 'metal', path: [[u - half, floor + y, w + b], [u + half, floor + y, w + b]], radii: [0.02, 0.02], sides: 5, colour: y > 0.5 ? red : blue })
  const reach = 0.78
  const top: Point3 = [u, eaves + 1.25, w]
  const feet: Point3[] = [[u - reach, eaves, w + reach], [u + reach, eaves, w + reach], [u + reach, eaves, w - reach], [u - reach, eaves, w - reach]]
  feet.forEach((foot, i) => {
    const next = feet[(i + 1) % 4]
    spot.quad({ material: 'metal', corners: [foot, next, top, top], colour: roofRed })
    // the roof is open below
    spot.quad({ material: 'metal', corners: [next, foot, top, top], colour: roofRed })
    spot.tube({ material: 'metal', path: [foot, top], radii: [0.045, 0.03], sides: 4, colour: blue })
  })
}

function addSlide({ spot, u }: { spot: Spot; u: number }) {
  const [top, foot] = [{ y: floor, w: half }, { y: 0.3, w: 2.4 }]
  const [left, right] = [u - 0.25 + 0.55, u + 0.25 + 0.55]
  spot.quad({ material: 'metal', corners: [[left, foot.y, foot.w], [right, foot.y, foot.w], [right, top.y, top.w], [left, top.y, top.w]], colour: steel })
  spot.quad({ material: 'metal', corners: [[left, 0.22, foot.w + 0.5], [right, 0.22, foot.w + 0.5], [right, foot.y, foot.w], [left, foot.y, foot.w]], colour: red })
  for (const side of [left - 0.03, right + 0.03]) {
    addPlank({ spot, u: side, path: [[top.y + 0.1, top.w], [foot.y + 0.06, foot.w], [0.26, foot.w + 0.5]] })
    spot.box({ material: 'metal', min: [side - 0.03, floor, half - 0.05], max: [side + 0.03, floor + 0.8, half + 0.3], colour: orange })
  }
}

/** Side of the slide through pairs of height and distance out of the front */
function addPlank({ spot, u, path }: { spot: Spot; u: number; path: [number, number][] }) {
  path.slice(1).forEach(([y, w], i) => {
    const [h, v] = path[i]
    for (const [a, b] of [[u - 0.03, u + 0.03], [u + 0.03, u - 0.03]]) spot.quad({ material: 'metal', corners: a < b ? [[a, y - 0.12, w], [a, y + 0.12, w], [a, h + 0.12, v], [a, h - 0.12, v]] : [[a, h - 0.12, v], [a, h + 0.12, v], [a, y + 0.12, w], [a, y - 0.12, w]], colour: red })
    spot.quad({ material: 'metal', corners: [[u - 0.03, y + 0.12, w], [u + 0.03, y + 0.12, w], [u + 0.03, h + 0.12, v], [u - 0.03, h + 0.12, v]], colour: red })
  })
}

/** Dark arched walkway between two towers with blue arched handrails */
function addBridge({ spot, from: [u, y], to: [v] }: { spot: Spot; from: Point3; to: Point3 }) {
  const middle = (u + v) / 2
  for (const [a, b, h, k] of [[u, middle, y, y + 0.14], [middle, v, y + 0.14, y]]) {
    spot.quad({ material: 'metal', corners: [[a, h, 0.4], [b, k, 0.4], [b, k, -0.4], [a, h, -0.4]], colour: rubber })
    spot.quad({ material: 'metal', corners: [[a, h, -0.4], [b, k, -0.4], [b, k, 0.4], [a, h, 0.4]], colour: rubber })
  }
  for (const w of [-0.42, 0.42]) for (const lift of [0.5, 0.85]) spot.tube({ material: 'metal', path: [[u, y + lift, w], [middle, y + lift + 0.22, w], [v, y + lift, w]], radii: [0.022, 0.022, 0.022], sides: 5, colour: blue })
}

/** Orange square panel with a round hole */
function addRingPanel(spot: Spot) {
  const middle: Point3 = [-0.8, floor + 0.45, half + 0.07]
  for (let i = 0; i < 16; i++) {
    const [a, b] = [i, i + 1].map((n) => (n * Math.PI) / 8 + Math.PI / 4)
    const [p, q, r, s] = [ringPoint(middle, a, 0.3), ringPoint(middle, a, squareReach(a)), ringPoint(middle, b, squareReach(b)), ringPoint(middle, b, 0.3)]
    spot.quad({ material: 'metal', corners: [p, q, r, s], colour: orange })
    spot.quad({ material: 'metal', corners: [s, r, q, p], colour: orange })
  }
}

function ringPoint([u, y, w]: Point3, angle: number, radius: number): Point3 {
  return [u + Math.cos(angle) * radius, y + Math.sin(angle) * radius, w]
}

/** Distance from the middle to the edge of the square panel */
function squareReach(angle: number) {
  return 0.45 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)))
}

/** Red ladder below the ring panel and the frame of bars at the right end */
function addBars(spot: Spot) {
  for (const u of [-1.2, -0.55]) spot.tube({ material: 'metal', path: [[u, 0, 1.35], [u, floor, half]], radii: [0.022, 0.022], sides: 5, colour: red })
  for (let i = 1; i < 5; i++) spot.tube({ material: 'metal', path: [[-1.2, i * 0.25, 1.35 - i * 0.17], [-0.55, i * 0.25, 1.35 - i * 0.17]], radii: [0.018, 0.018], sides: 5, colour: red })
  for (const u of [3.1, 3.9]) for (const w of [-half, half]) spot.box({ material: 'metal', min: [u - 0.05, -0.3, w - 0.05], max: [u + 0.05, 2.35, w + 0.05], colour: wood })
  for (const y of [0.6, 1.1, 1.6, 2.1]) {
    for (const w of [-half, half]) spot.tube({ material: 'metal', path: [[2.4, y, w], [3.9, y, w]], radii: [0.02, 0.02], sides: 5, colour: y > 1.5 ? red : wood })
    spot.tube({ material: 'metal', path: [[3.9, y, -half], [3.9, y, half]], radii: [0.02, 0.02], sides: 5, colour: red })
  }
}
