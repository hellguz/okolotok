import { Color } from 'three/webgpu'
import type { Point3, Spot } from '../street/spot'
import { addPlankWalls } from './add-plank-walls'
import { addSpotGable } from './add-spot-gable'

type GardenKind = 'wood-pile' | 'well' | 'vegetable-bed' | 'letter-box' | 'water-barrel'

const birch = ['#cdbfa0', '#b89a6c', '#c7a878', '#a88d66', '#d6c7a6'].map((colour) => new Color(colour))
const bark = new Color('#8f8a80')
const greyWood = new Color('#857d72')
const slate = new Color('#8d8f8b')
const steel = new Color('#a4a8a9')
const iron = new Color('#4a4038')
const soil = new Color('#43352a')
const ring = new Color('#9a968c')
const boxes = ['#2f5b8f', '#2f6044', '#8b9092'].map((colour) => new Color(colour))
const barrels = ['#2b5c94', '#6b3b2a', '#3d6b4a'].map((colour) => new Color(colour))
/** Cabbage, carrots, onions, potatoes: colour, height, width and gap of a plant */
const crops = [
  { colour: new Color('#7f9f78'), height: 0.26, radius: 0.19, gap: 0.46 },
  { colour: new Color('#4f8038'), height: 0.24, radius: 0.09, gap: 0.2 },
  { colour: new Color('#6f9455'), height: 0.34, radius: 0.05, gap: 0.17 },
  { colour: new Color('#456b33'), height: 0.42, radius: 0.2, gap: 0.38 },
]

/** Things between house and fence */
export function addGardenItem({ spot, kind, design }: { spot: Spot; kind: GardenKind; design: number }) {
  if (kind === 'wood-pile') return addWoodPile(spot)
  if (kind === 'well') return addWell(spot)
  if (kind === 'vegetable-bed') return addVegetableBed({ spot, design })
  if (kind === 'letter-box') return addLetterBox({ spot, design })
  const colour = barrels[design % barrels.length]
  spot.turned({ material: 'metal', at: [0, 0], profile: [[-0.05, 0.28], [0.28, 0.29], [0.3, 0.305], [0.33, 0.29], [0.57, 0.29], [0.6, 0.305], [0.63, 0.29], [0.88, 0.285], [0.88, 0.26], [0.78, 0.255], [0.78, 0.01]], sides: 14, colour })
}

/** Split birch in rows under a sheet of slate; the ends of the logs look to the front */
function addWoodPile(spot: Spot) {
  const [half, rows, step] = [1.45, 9, 0.145]
  spot.box({ material: 'timber', min: [-half, 0.02, -0.2], max: [half, rows * step - 0.04, 0.14], colour: iron })
  for (let row = 0; row < rows; row++) for (let i = 0; i < 20 - (row % 2); i++) {
    const seed = (i * 7 + row * 13) % 11
    const u = -half + 0.075 + (i + (row % 2) * 0.5) * 0.147
    const y = 0.1 + row * step + (seed % 3) * 0.006
    const radius = 0.066 + (seed % 4) * 0.004
    const front = 0.2 + (seed % 5) * 0.012
    const turn = seed * 0.6
    // split logs are wedges, some stay round
    const corners = seed % 4 === 0 ? 7 : 3 + (seed % 2)
    const outline = Array.from({ length: corners }, (_, k): [number, number] => [u + Math.cos(turn + (k / corners) * Math.PI * 2) * radius, y + Math.sin(turn + (k / corners) * Math.PI * 2) * radius])
    spot.slab({ material: 'timber', outline, from: -0.02, to: front, colour: birch[seed % birch.length] })
    if (seed % 3 === 0) spot.slab({ material: 'timber', outline, from: -0.26, to: -0.18, colour: bark })
  }
  for (const u of [-half - 0.06, half + 0.06]) for (const w of [-0.2, 0.18]) spot.box({ material: 'timber', min: [u - 0.035, -0.2, w - 0.035], max: [u + 0.035, w > 0 ? 1.62 : 1.48, w + 0.035], colour: greyWood })
  spot.quad({ material: 'waveSheet', corners: [[half + 0.25, 1.46, -0.45], [-half - 0.25, 1.46, -0.45], [-half - 0.25, 1.68, 0.5], [half + 0.25, 1.68, 0.5]], colour: slate })
  spot.quad({ material: 'waveSheet', corners: [[-half - 0.25, 1.45, -0.45], [half + 0.25, 1.45, -0.45], [half + 0.25, 1.67, 0.5], [-half - 0.25, 1.67, 0.5]], colour: slate })
}

/** Concrete ring in a wooden case with a windlass under a small gabled roof */
function addWell(spot: Spot) {
  spot.turned({ material: 'wornConcrete', at: [0, 0], profile: [[-0.3, 0.55], [0.72, 0.55], [0.72, 0.45], [0.3, 0.45]], sides: 20, colour: ring })
  spot.turned({ material: 'metal', at: [0, 0], profile: [[0.4, 0.45], [0.41, 0.01]], sides: 12, colour: iron })
  for (const u of [-0.72, 0.72]) spot.box({ material: 'timber', min: [u - 0.05, -0.3, -0.05], max: [u + 0.05, 1.75, 0.05], colour: greyWood })
  spot.tube({ material: 'timber', path: [[-0.68, 1.12, 0], [0.68, 1.12, 0]], radii: [0.095, 0.095], sides: 9, colour: greyWood })
  spot.tube({ material: 'metal', path: [[0.66, 1.12, 0], [0.92, 1.12, 0], [0.92, 0.82, 0.05], [1.12, 0.82, 0.05]], radii: [0.013, 0.013, 0.013, 0.013], sides: 5, colour: iron })
  spot.tube({ material: 'metal', path: [[0.1, 1.05, 0.09], [0.1, 0.98, 0.1]], radii: [0.006, 0.006], sides: 4, colour: steel })
  spot.turned({ material: 'metal', at: [0.28, 0.5], profile: [[0.74, 0.1], [0.99, 0.14], [0.99, 0.125], [0.8, 0.09]], sides: 12, colour: steel })
  addSpotGable({ spot, half: 0.78, depth: 1.1, eaves: 1.7, rise: 0.55, over: 0.16, material: 'profiledSheet', colour: new Color('#2f5a40'), trim: greyWood, gable: { material: 'boards', colour: greyWood } })
}

function addVegetableBed({ spot, design }: { spot: Spot; design: number }) {
  const { colour, height, radius, gap } = crops[design % crops.length]
  const [w, d] = [0.5, 2.4]
  addPlankWalls({ spot, material: 'boards', min: [-w, -0.15, -d], max: [w, 0.17, d], colour: greyWood })
  spot.quad({ material: 'hedge', corners: [[-w, 0.14, d], [w, 0.14, d], [w, 0.14, -d], [-w, 0.14, -d]], colour: soil })
  const across = Math.max(Math.floor((w * 2 - 0.1) / gap), 1)
  for (let i = 0; i < Math.floor((d * 2 - 0.2) / gap); i++) for (let k = 0; k < across; k++) {
    const seed = ((i * 5 + k * 3) % 7) / 7
    const at: [number, number] = [(k - (across - 1) / 2) * gap + (seed - 0.5) * 0.05, -d + 0.1 + (i + 0.5) * gap]
    const size = 0.8 + seed * 0.4
    spot.turned({ material: 'hedge', at, profile: [[0.13, radius * 0.35], [0.14 + height * 0.45 * size, radius * size], [0.14 + height * size, radius * 0.25]], sides: 5, colour: colour.clone().multiplyScalar(0.85 + seed * 0.3) })
  }
}

/** Tin box that hangs on a fence or gate; its place is the foot of the fence */
function addLetterBox({ spot, design }: { spot: Spot; design: number }) {
  const colour = boxes[design % boxes.length]
  const side: [number, number][] = [[-0.19, 1.12], [0.19, 1.12], [0.19, 1.4], [-0.19, 1.4]]
  spot.slab({ material: 'metal', outline: side, from: 0.03, to: 0.12, colour })
  const lid: [Point3, Point3, Point3, Point3] = [[-0.205, 1.385, 0.14], [0.205, 1.385, 0.14], [0.205, 1.45, 0.02], [-0.205, 1.45, 0.02]]
  spot.quad({ material: 'metal', corners: lid, colour })
  spot.box({ material: 'metal', min: [-0.13, 1.33, 0.12], max: [0.13, 1.345, 0.123], colour: iron })
  for (const u of [-0.04, 0, 0.04]) spot.box({ material: 'metal', min: [u - 0.01, 1.17, 0.12], max: [u + 0.01, 1.19, 0.123], colour: iron })
}
