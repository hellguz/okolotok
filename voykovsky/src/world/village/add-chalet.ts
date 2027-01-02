import { Color } from 'three/webgpu'
import type { Spot } from '../street/spot'

/** Wall and trim of the row beside the five-storey house: photos 127132999408540 and 526634074996259 */
const looks = [
  { wall: new Color('#b5753a'), trim: new Color('#6b4428') }, { wall: new Color('#8fb4c4'), trim: new Color('#6b4428') }, { wall: new Color('#d3ae4a'), trim: new Color('#6b4428') },
  { wall: new Color('#c98f93'), trim: new Color('#6b4428') }, { wall: new Color('#dccbc2'), trim: new Color('#6b4428') }, { wall: new Color('#6e4a30'), trim: new Color('#e3dfd3') },
]
const roof = new Color('#5b3a26')
const inside = new Color('#1c1815')
const [half, depth, eaves, ridge] = [1.25, 1, 2.05, 2.95]

/** Small wooden stall with a steep gable and a closed hatch flap, as trade fairs put up in rows */
export function addChalet({ spot, design }: { spot: Spot; design: number }) {
  const { wall, trim } = looks[design % looks.length]
  spot.box({ material: 'boards', min: [-half, -0.1, -depth], max: [half, eaves, depth], colour: wall })
  spot.slab({ material: 'boards', outline: [[-half, eaves], [half, eaves], [0, ridge]], from: -depth, to: depth, colour: wall })
  // the hatch: dark opening, counter and the flap held up by two sticks
  spot.box({ material: 'metal', min: [-half + 0.22, 1, depth], max: [half - 0.22, 1.86, depth + 0.015], colour: inside })
  spot.box({ material: 'timber', min: [-half + 0.12, 0.93, depth], max: [half - 0.12, 0.98, depth + 0.34], colour: trim })
  spot.slab({ material: 'boards', outline: [[-half + 0.2, 1.86], [half - 0.2, 1.86], [half - 0.2, 1.92], [-half + 0.2, 1.92]], from: depth, to: depth + 0.72, colour: wall })
  for (const side of [-1, 1]) {
    spot.tube({ material: 'timber', path: [[side * (half - 0.26), 1.3, depth + 0.02], [side * (half - 0.26), 1.87, depth + 0.62]], radii: [0.018, 0.018], sides: 5, colour: trim })
    spot.box({ material: 'timber', min: [side * half - 0.06, 0, depth - 0.06], max: [side * half + 0.06, eaves, depth + 0.03], colour: trim })
    spot.box({ material: 'timber', min: [side * half - 0.06, 0, -depth - 0.03], max: [side * half + 0.06, eaves, -depth + 0.06], colour: trim })
    addSlope({ spot, side })
    // barge boards along the front gable
    const outline: [number, number][] = [[side * (half + 0.22), eaves - 0.2], [0, ridge + 0.02], [0, ridge + 0.17], [side * (half + 0.22), eaves - 0.05]]
    spot.slab({ material: 'timber', outline: side > 0 ? outline : outline.toReversed(), from: depth + 0.26, to: depth + 0.3, colour: trim })
  }
  for (const u of [-0.65, 0, 0.65]) spot.box({ material: 'timber', min: [u - 0.03, 0.05, depth], max: [u + 0.03, 0.93, depth + 0.025], colour: trim })
}

function addSlope({ spot, side }: { spot: Spot; side: number }) {
  const outline: [number, number][] = [[side * (half + 0.24), eaves - 0.14], [side * (half + 0.24), eaves - 0.08], [0, ridge + 0.1], [0, ridge + 0.02]]
  spot.slab({ material: 'profiledSheet', outline: side > 0 ? outline : outline.toReversed(), from: -depth - 0.2, to: depth + 0.28, colour: roof })
}
