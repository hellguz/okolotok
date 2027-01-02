import { Color } from 'three/webgpu'
import type { Spot } from '../street/spot'
import type { StreetMaterial } from '../street/street-parts'
import { addPlankWalls } from './add-plank-walls'
import { addSpotGable } from './add-spot-gable'

const greyWood = new Color('#857d72')
const darkWood = new Color('#5f564b')
const log = new Color('#7a5a3c')
const white = new Color('#d6d5cd')
const pane = new Color('#1d2427')
const slate = new Color('#8d8f8b')
const iron = new Color('#4a4038')
const steel = new Color('#a4a8a9')
const stone = new Color('#98958c')

/** Boards standing, green sheet or siding */
const sheds: { material: StreetMaterial; colour: Color; isUpright: boolean; roof: Color }[] = [
  { material: 'boards', colour: greyWood, isUpright: true, roof: slate },
  { material: 'profiledSheet', colour: new Color('#2f5a40'), isUpright: false, roof: new Color('#2f5a40') },
  { material: 'siding', colour: new Color('#cfc4a0'), isUpright: false, roof: new Color('#4c3426') },
]

/** Small buildings of a yard: shed, bath house of round logs, toilet cabin */
export function addOuthouse({ spot, kind, design }: { spot: Spot; kind: 'shed' | 'bath-house' | 'summer-toilet'; design: number }) {
  if (kind === 'shed') return addShed({ spot, design })
  if (kind === 'bath-house') return addBathHouse(spot)
  addPlankWalls({ spot, material: 'boards', min: [-0.55, -0.1, -0.6], max: [0.55, 2, 0.6], colour: greyWood, isUpright: true })
  addDoor({ spot, u: 0, depth: 0.6, width: 0.7, height: 1.8, colour: darkWood })
  addLeanRoof({ spot, half: 0.55, depth: 0.6, front: 2.25, back: 1.95, colour: slate })
  addPlankWalls({ spot, material: 'boards', min: [-0.55, 1.98, -0.55], max: [0.55, 2.02, 0.6], colour: greyWood })
}

function addShed({ spot, design }: { spot: Spot; design: number }) {
  const { material, colour, isUpright, roof } = sheds[design % sheds.length]
  const [w, d, front, back] = [1.9, 1.4, 2.45, 2.05]
  for (const u of [-w + 0.15, 0, w - 0.15]) for (const at of [-d + 0.15, d - 0.15]) spot.box({ material: 'wornConcrete', min: [u - 0.14, -0.4, at - 0.14], max: [u + 0.14, 0.1, at + 0.14], colour: stone })
  addPlankWalls({ spot, material, min: [-w, 0.08, -d], max: [w, back - 0.02, d], colour, isUpright })
  spot.quad({ material, corners: isUpright ? [[w, back - 0.02, d], [w, front - 0.02, d], [-w, front - 0.02, d], [-w, back - 0.02, d]] : [[-w, back - 0.02, d], [w, back - 0.02, d], [w, front - 0.02, d], [-w, front - 0.02, d]], colour })
  for (const side of [-1, 1]) {
    const [near, far] = side > 0 ? [d, -d] : [-d, d]
    const [a, b] = side > 0 ? [front, back] : [back, front]
    spot.quad({ material, corners: [[side * w, back - 0.03, near], [side * w, back - 0.03, far], [side * w, b - 0.02, far], [side * w, a - 0.02, near]], colour })
  }
  addLeanRoof({ spot, half: w, depth: d, front, back, colour: roof, material: design % sheds.length ? 'profiledSheet' : 'waveSheet' })
  for (const u of [-w, w - 0.09]) spot.box({ material: 'boards', min: [u, 0.08, d], max: [u + 0.09, front, d + 0.025], colour: isUpright ? darkWood : white })
  addDoor({ spot, u: 0.75, depth: d, width: 0.95, height: 1.85, colour: isUpright ? darkWood : iron })
  addSmallWindow({ spot, u: -0.85, y: 1.2, depth: d, size: [0.6, 0.5] })
}

function addLeanRoof({ spot, half, depth, front, back, colour, material = 'waveSheet' }: { spot: Spot; half: number; depth: number; front: number; back: number; colour: Color; material?: StreetMaterial }) {
  const [w, d] = [half + 0.22, depth + 0.3]
  const slope = (front - back) / (depth * 2) * 0.3
  const [high, low] = [front + slope, back - slope]
  spot.quad({ material, corners: [[w, low + 0.05, -d], [-w, low + 0.05, -d], [-w, high + 0.05, d], [w, high + 0.05, d]], colour })
  spot.quad({ material: 'boards', corners: [[-w, low, -d], [w, low, -d], [w, high, d], [-w, high, d]], colour: darkWood })
  spot.box({ material: 'boards', min: [-w, high - 0.07, d - 0.01], max: [w, high + 0.05, d + 0.015], colour: darkWood })
  for (const u of [-half * 0.7, 0, half * 0.7]) spot.box({ material: 'timber', min: [u - 0.03, high - 0.13, depth], max: [u + 0.03, high - 0.02, d - 0.02], colour: darkWood })
}

function addDoor({ spot, u, depth, width, height, colour }: { spot: Spot; u: number; depth: number; width: number; height: number; colour: Color }) {
  const [a, b] = [u - width / 2, u + width / 2]
  const front = depth + 0.035
  spot.quad({ material: 'boards', corners: [[b, 0.12, front], [b, height, front], [a, height, front], [a, 0.12, front]], colour })
  for (const y of [0.4, height - 0.35]) {
    spot.box({ material: 'boards', min: [a, y, depth], max: [b, y + 0.11, front + 0.022], colour })
    spot.box({ material: 'metal', min: [a - 0.05, y + 0.04, front], max: [a + width * 0.6, y + 0.07, front + 0.03], colour: iron })
  }
  spot.box({ material: 'metal', min: [b - 0.12, height * 0.52, front], max: [b - 0.09, height * 0.52 + 0.14, front + 0.045], colour: steel })
  for (const [from, to] of [[a - 0.07, a], [b, b + 0.07]]) spot.box({ material: 'boards', min: [from, 0.1, depth], max: [to, height + 0.07, depth + 0.045], colour })
  spot.box({ material: 'boards', min: [a, height, depth], max: [b, height + 0.07, depth + 0.045], colour })
}

function addSmallWindow({ spot, u, y, depth, size: [width, height] }: { spot: Spot; u: number; y: number; depth: number; size: number[] }) {
  const [a, b, top] = [u - width / 2, u + width / 2, y + height]
  spot.quad({ material: 'darkGlass', corners: [[a, y, depth + 0.012], [b, y, depth + 0.012], [b, top, depth + 0.012], [a, top, depth + 0.012]], colour: pane })
  for (const [u0, u1, y0, y1] of [[a - 0.06, a, y - 0.06, top + 0.06], [b, b + 0.06, y - 0.06, top + 0.06], [a, b, y - 0.06, y], [a, b, top, top + 0.06], [u - 0.015, u + 0.015, y, top]]) spot.box({ material: 'boards', min: [u0, y0, depth], max: [u1, y1, depth + 0.04], colour: white })
}

/** Round logs with crossed ends, a boarded gable and an iron stove pipe */
function addBathHouse(spot: Spot) {
  const [w, d, course, courses] = [1.9, 2.4, 0.2, 11]
  const eaves = 0.2 + course * courses
  spot.box({ material: 'wornConcrete', min: [-w - 0.05, -0.5, -d - 0.05], max: [w + 0.05, 0.2, d + 0.05], colour: stone })
  spot.box({ material: 'timber', min: [-w + 0.05, 0.2, -d + 0.05], max: [w - 0.05, eaves, d - 0.05], colour: darkWood })
  for (let i = 0; i < courses; i++) {
    const tone = log.clone().multiplyScalar(0.84 + ((i * 5) % 7) * 0.045)
    const y = 0.3 + i * course
    const isDoorway = y < 2
    for (const side of [-1, 1]) {
      addLog({ spot, from: [-w - 0.24, y, side * d], to: [isDoorway && side > 0 ? 0.25 : w + 0.24, y, side * d], colour: tone })
      if (isDoorway && side > 0) addLog({ spot, from: [1.2, y, d], to: [w + 0.24, y, d], colour: tone })
      addLog({ spot, from: [side * w, y + course / 2, -d - 0.24], to: [side * w, y + course / 2, d + 0.24], colour: tone })
    }
  }
  addDoor({ spot, u: 0.72, depth: d + 0.05, width: 0.78, height: 1.9, colour: log })
  addSmallWindow({ spot, u: -0.95, y: 1.15, depth: d + 0.115, size: [0.5, 0.45] })
  addSpotGable({ spot, half: w, depth: d * 2, eaves, rise: 1.35, over: 0.4, material: 'profiledSheet', colour: new Color('#6d2f29'), trim: greyWood, gable: { material: 'boards', colour: log } })
  spot.tube({ material: 'metal', path: [[0.8, eaves + 0.3, -1], [0.8, eaves + 1.75, -1]], radii: [0.09, 0.09], sides: 10, colour: iron })
  spot.turned({ material: 'metal', at: [0.8, -1], profile: [[eaves + 1.85, 0.17], [eaves + 1.98, 0.01]], sides: 10, colour: steel })
  spot.box({ material: 'boards', min: [0.2, -0.2, d + 0.1], max: [1.25, 0.16, d + 0.75], colour: greyWood })
}

function addLog({ spot, from, to, colour }: { spot: Spot; from: [number, number, number]; to: [number, number, number]; colour: Color }) {
  const isAcross = from[2] === to[2]
  const [first, last] = [from, to].map((point, i): [number, number, number] => {
    const step = i ? 0.002 : -0.002
    return isAcross ? [point[0] + step, point[1], point[2]] : [point[0], point[1], point[2] + step]
  })
  spot.tube({ material: 'timber', path: [first, from, to, last], radii: [0.001, 0.112, 0.112, 0.001], sides: 8, colour })
}
