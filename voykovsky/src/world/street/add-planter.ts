import { Color } from 'three/webgpu'
import { addBar } from './add-bar'
import type { Point3, Spot } from './spot'

const stone = new Color('#a69c8a')
const clay = new Color('#a65b3c')
const box = new Color('#3d4143')
const boards = ['#6b5d4b', '#7a6c58', '#5f5344'].map((colour) => new Color(colour))
const earth = new Color('#3a2e22')
/** Redder than green, which the material takes for wood, so that it stays in winter */
const heart = new Color('#24231a')
const greens = ['#3f5a2c', '#4c6a34', '#35502a', '#587238'].map((colour) => new Color(colour))
const petals = ['#c33a3a', '#e3dccb', '#d98a2c', '#8f3f7d'].map((colour) => new Color(colour))
/** Places in the leaf texture: beyond the fallen ones the leaves of box stay all year, on them they fall */
const [evergreen, summer] = [[0.3, 0.3, 0.4, 0.4], [0, 0, 0.1, 0.1]]
const turn = 2.39996

/** Design 0 is a stone tub with a ball of box, 1 a long sheet-metal box with a clipped hedge, 2 a clay pot with summer flowers, 3 a long weathered wooden box with an evergreen hedge, 4 half a barrel with a small round tree */
export function addPlanter({ spot, design }: { spot: Spot; design: number }) {
  if (design === 1) return addTrough(spot)
  if (design === 2) return addPot(spot)
  if (design === 3) return addWoodenBox(spot)
  if (design === 4) return addBarrel(spot)
  spot.turned({ material: 'plinth', at: [0, 0], profile: [[-0.05, 0.24], [0.05, 0.25], [0.08, 0.22], [0.14, 0.24], [0.42, 0.37], [0.48, 0.42], [0.55, 0.42], [0.55, 0.36], [0.48, 0.35]], sides: 20, colour: stone })
  spot.turned({ material: 'hedge', at: [0, 0], profile: [[0.49, 0.36], [0.5, 0.002]], sides: 12, colour: earth })
  spot.round({ material: 'hedge', profile: ballOf({ y: 0.86, radius: 0.31 }), sides: 12, colour: heart })
  addBall({ spot, y: 0.86, radius: 0.34, leaves: 520 })
}

function addTrough(spot: Spot) {
  const [half, deep] = [0.6, 0.2]
  spot.box({ material: 'metal', min: [-half, 0.03, -deep], max: [half, 0.5, deep], colour: box })
  spot.box({ material: 'metal', min: [-half - 0.015, 0.47, -deep - 0.015], max: [half + 0.015, 0.505, deep + 0.015], colour: box })
  for (const u of [-half + 0.08, half - 0.08]) spot.box({ material: 'metal', min: [u - 0.03, -0.05, -deep + 0.03], max: [u + 0.03, 0.03, deep - 0.03], colour: box })
  spot.box({ material: 'hedge', min: [-half + 0.05, 0.5, -deep + 0.05], max: [half - 0.05, 0.98, deep - 0.05], colour: heart })
  addHedge({ spot, w: half * 2 - 0.06, h: 0.52, d: deep * 2 - 0.04, low: 0.5 })
}

/** Leaves on all sides of a clipped block */
function addHedge({ spot, w, h, d, low }: { spot: Spot; w: number; h: number; d: number; low: number }) {
  const faces: { area: number; at: (a: number, b: number) => Point3; out: Point3 }[] = [
    { area: w * h, at: (a, b) => [(a - 0.5) * w, low + b * h, d / 2], out: [0, 0, 1] }, { area: w * h, at: (a, b) => [(a - 0.5) * w, low + b * h, -d / 2], out: [0, 0, -1] },
    { area: d * h, at: (a, b) => [w / 2, low + b * h, (a - 0.5) * d], out: [1, 0, 0] }, { area: d * h, at: (a, b) => [-w / 2, low + b * h, (a - 0.5) * d], out: [-1, 0, 0] },
    { area: w * d, at: (a, b) => [(a - 0.5) * w, low + h, (b - 0.5) * d], out: [0, 1, 0] },
  ]
  faces.forEach(({ area, at, out }, face) => {
    for (let i = 0; i < area * 420; i++) addLeaf({ spot, i: i + face * 999, at: at((i * 0.618034) % 1, share(i + face * 77)), out, size: 0.036, uv: evergreen, colour: greens[Math.floor(share(i + face) * greens.length)] })
  })
}

function addBall({ spot, y, radius, leaves }: { spot: Spot; y: number; radius: number; leaves: number }) {
  for (let i = 0; i < leaves; i++) {
    const rise = 1 - ((i + 0.5) / leaves) * 2
    const flat = Math.sqrt(1 - rise * rise)
    const out: Point3 = [Math.sin(i * turn) * flat, rise, Math.cos(i * turn) * flat]
    addLeaf({ spot, i, at: [out[0] * radius, y + rise * radius, out[2] * radius], out, size: 0.034, uv: evergreen, colour: greens[Math.floor(share(i) * greens.length)] })
  }
}

function addWoodenBox(spot: Spot) {
  const [half, deep, tall] = [0.8, 0.22, 0.5]
  for (let row = 0; row < 4; row++) {
    const y = 0.09 + row * 0.115
    for (const side of [-1, 1]) {
      addBar({ spot, from: [-half, y, side * deep], to: [half, y, side * deep], across: [0, 1, 0], wide: 0.11, thick: 0.024, colour: boards[(row + side + 4) % boards.length] })
      addBar({ spot, from: [side * half, y, -deep], to: [side * half, y, deep], across: [0, 1, 0], wide: 0.11, thick: 0.024, colour: boards[(row + side + 5) % boards.length] })
    }
  }
  for (const u of [-half, half]) for (const w of [-deep, deep]) spot.box({ material: 'metal', min: [u - 0.035, 0, w - 0.035], max: [u + 0.035, tall + 0.02, w + 0.035], colour: boards[1] })
  spot.box({ material: 'hedge', min: [-half + 0.03, 0.4, -deep + 0.03], max: [half - 0.03, tall - 0.05, deep - 0.03], colour: earth })
  spot.box({ material: 'hedge', min: [-half + 0.08, tall - 0.05, -deep + 0.07], max: [half - 0.08, 1.12, deep - 0.07], colour: heart })
  addHedge({ spot, w: half * 2 - 0.1, h: 0.7, d: deep * 2 - 0.06, low: tall - 0.03 })
}

function addBarrel(spot: Spot) {
  spot.turned({ material: 'metal', at: [0, 0], profile: [[0, 0.25], [0.2, 0.285], [0.42, 0.3], [0.425, 0.275], [0.36, 0.27]], sides: 20, colour: boards[0] })
  for (const [y, radius] of [[0.07, 0.268], [0.33, 0.301]]) spot.turned({ material: 'metal', at: [0, 0], profile: [[y - 0.018, radius], [y + 0.018, radius + 0.003]], sides: 20, colour: box })
  spot.turned({ material: 'hedge', at: [0, 0], profile: [[0.365, 0.272], [0.375, 0.002]], sides: 12, colour: earth })
  spot.turned({ material: 'hedge', at: [0, 0], profile: [[0.34, 0.022], [1.3, 0.016]], sides: 7, colour: earth })
  spot.round({ material: 'hedge', profile: ballOf({ y: 1.45, radius: 0.24 }), sides: 12, colour: heart })
  addBall({ spot, y: 1.45, radius: 0.27, leaves: 380 })
}

function addPot(spot: Spot) {
  spot.turned({ material: 'plaster', at: [0, 0], profile: [[0, 0.15], [0.3, 0.215], [0.3, 0.235], [0.37, 0.24], [0.37, 0.205], [0.32, 0.2]], sides: 18, colour: clay })
  spot.turned({ material: 'hedge', at: [0, 0], profile: [[0.325, 0.205], [0.335, 0.002]], sides: 12, colour: earth })
  const flower = petals[Math.abs(Math.round(spot.origin.x * 3 + spot.origin.z)) % petals.length]
  for (let i = 0; i < 230; i++) {
    const reach = Math.sqrt((i % 77) / 77)
    const at: Point3 = [Math.sin(i * turn) * reach * 0.27, 0.36 + (1 - reach * reach * 0.7) * 0.2 * (0.4 + share(i) * 0.7), Math.cos(i * turn) * reach * 0.27]
    addLeaf({ spot, i, at, out: [Math.sin(i * turn) * reach, 1, Math.cos(i * turn) * reach], size: 0.036, uv: summer, colour: greens[i % greens.length] })
    // blossoms are planted anew for every season
    if (i % 4 === 0) addLeaf({ spot, i: i + 500, at: [at[0], at[1] + 0.03, at[2]], out: [0, 1, 0], size: 0.03, uv: evergreen, colour: flower })
  }
}

/** Small tilted leaf that stands out of the bush */
function addLeaf({ spot, i, at, out, size, uv, colour }: { spot: Spot; i: number; at: Point3; out: Point3; size: number; uv: number[]; colour: Color }) {
  const [a, b, c] = [share(i * 1.3 + 0.2) - 0.5, share(i * 2.1 + 0.4) - 0.5, share(i * 3.7 + 0.6) - 0.5]
  const across: Point3 = [a, b * 0.8, c]
  const length = Math.hypot(...across) + 0.01
  const [s, t] = [across.map((value) => (value / length) * size * 0.62), out.map((value, axis) => (value * 0.45 + [c, a, b][axis] * 1.1) * size)]
  const corner = (k: number, m: number): Point3 => [at[0] + s[0] * k + t[0] * m, at[1] + s[1] * k + t[1] * m, at[2] + s[2] * k + t[2] * m]
  spot.quad({ material: 'hedge', corners: [corner(-1, 0), corner(0, -1), corner(1, 0), corner(0, 1)], uv, colour })
}

function ballOf({ y, radius }: { y: number; radius: number }) {
  return Array.from({ length: 8 }, (_, i): [number, number] => [y - Math.cos((i / 7) * Math.PI) * radius, Math.max(Math.sin((i / 7) * Math.PI) * radius, 0.002)])
}

/** Repeatable value from 0 to 1 */
function share(seed: number) {
  const value = Math.sin(seed * 12.9898 + 4.1) * 43758.5453
  return value - Math.floor(value)
}
