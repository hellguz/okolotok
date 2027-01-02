import { Color } from 'three/webgpu'
import { fountainShape } from './fountain-shape'
import type { Point3, Spot } from './spot'

const { radius, petals, notch, rim, waterLevel, cup, jet, colours } = fountainShape
const [concrete, inside] = [colours.concrete, colours.inside].map((colour) => new Color(colour))
const petalColours = colours.petals.map((colour) => new Color(colour))
const patternColours = colours.pattern.map((colour) => new Color(colour))
const water = new Color('#ffffff')
/** Pieces along one petal */
const pieces = 12
const patchesPerPetal = 5
/** Metres the basin reaches into the ground */
const footing = 0.15

/** Low basin like a flower with a small bowl on a stem in the middle; water and jets show in season only */
export function addFountain(spot: Spot) {
  const inner = radius - rim.width
  for (let petal = 0; petal < petals; petal++) {
    const [from, to] = [petal, petal + 1]
    const colour = petalColours[petal % petalColours.length]
    addRing({ spot, from, to, colour, profile: [[-footing, radius], [rim.height - 0.07, radius]] })
    addRing({ spot, from, to, colour: concrete, profile: [[rim.height - 0.07, radius], [rim.height - 0.02, radius + 0.02], [rim.height, radius - 0.04], [rim.height, inner + 0.03], [rim.height - 0.04, inner]] })
    addRing({ spot, from, to, colour: inside, profile: [[rim.height - 0.04, inner], [0.1, inner - 0.06], [0.05, inner - 0.2], [0.05, 0.2]] })
    addPattern({ spot, petal })
    addRing({ spot, from, to, colour: water, material: 'pool', profile: [[waterLevel, inner + 0.01], [waterLevel, 0.1]] })
  }
  addCup(spot)
}

/** Coloured patches of uneven size on the outside, in place of the abstract painting that no photo shows */
function addPattern({ spot, petal }: { spot: Spot; petal: number }) {
  for (let i = 0; i < patchesPerPetal; i++) {
    const seed = petal * patchesPerPetal + i
    const from = petal + (i + 0.12 + 0.3 * share(seed)) / patchesPerPetal
    const to = petal + (i + 0.62 + 0.34 * share(seed + 50)) / patchesPerPetal
    const low = 0.04 + 0.12 * share(seed + 100)
    const colour = patternColours[Math.floor(share(seed + 150) * patternColours.length)]
    addRing({ spot, from, to, colour, profile: [[low, radius + 0.004], [low + 0.1 + 0.14 * share(seed + 200), radius + 0.004]] })
  }
}

function addCup(spot: Spot) {
  const { height, radius: reach, petals: count } = cup
  spot.round({ material: 'plaster', profile: [[0, 0.42], [0.14, 0.4], [0.2, 0.24], [0.5, 0.17], [height - 0.3, 0.2], [height - 0.22, 0.3]], sides: 24, colour: concrete })
  for (let petal = 0; petal < count; petal++) {
    const part = { spot, from: petal, to: petal + 1, count, notch: 0.1 }
    addRing({ ...part, colour: petalColours[petal % petalColours.length], profile: [[height - 0.24, 0.25], [height - 0.16, reach * 0.7], [height, reach], [height + 0.02, reach - 0.03], [height, reach - 0.07], [height - 0.1, reach * 0.62], [height - 0.13, 0.02]] })
    addRing({ ...part, colour: water, material: 'pool', profile: [[height - 0.025, reach - 0.08], [height - 0.025, 0.05]] })
    addFall({ spot, angle: ((petal + 0.5) / count) * Math.PI * 2 })
  }
  spot.tube({ material: 'metal', path: [[0, height - 0.15, 0], [0, height + 0.06, 0]], radii: [0.03, 0.02], sides: 8, colour: concrete })
  spot.tube({ material: 'jet', path: [[0, height + 0.05, 0], [0, height + jet * 0.6, 0], [0, height + jet, 0]], radii: [0.022, 0.04, 0.01], sides: 8, colour: water })
  spot.round({ material: 'jet', profile: [[height, 0.26], [height + jet * 0.55, 0.17], [height + jet * 0.9, 0.09], [height + jet, 0.01]], sides: 14, colour: water })
}

/** Water running over the middle of a petal of the small bowl into the basin */
function addFall({ spot, angle }: { spot: Spot; angle: number }) {
  const [u, w] = [Math.sin(angle), Math.cos(angle)]
  const path = Array.from({ length: 7 }, (_, i): Point3 => {
    const t = i / 6
    const reach = cup.radius - 0.04 + 0.34 * t
    return [u * reach, cup.height + 0.02 - (cup.height - waterLevel) * t * t, w * reach]
  })
  spot.tube({ material: 'jet', path, radii: path.map((_, i) => 0.03 - i * 0.002), sides: 6, colour: water })
}

/** Skin of a flower-shaped body from one petal to another, through pairs of height and radius */
function addRing({ spot, from, to, profile, colour, material = 'plaster', count = petals, notch: depth = notch }: { spot: Spot; from: number; to: number; profile: [number, number][]; colour: Color; material?: 'plaster' | 'pool'; count?: number; notch?: number }) {
  const steps = Math.max(Math.round((to - from) * pieces), 2)
  const points = profile.map(([y, reach]) => Array.from({ length: steps + 1 }, (_, i): Point3 => {
    const turn = from + ((to - from) * i) / steps
    const angle = (turn / count) * Math.PI * 2
    const r = reach * (1 - depth * (1 - Math.sin((turn % 1) * Math.PI) ** 0.7))
    return [Math.sin(angle) * r, y, Math.cos(angle) * r]
  }))
  spot.skin({ material, points, colour })
}

/** Fixed number from 0 to 1 for a seed */
function share(seed: number) {
  const value = Math.sin(seed * 12.9898 + 4.1) * 43758.5453
  return value - Math.floor(value)
}
