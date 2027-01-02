import type { Color } from 'three/webgpu'
import type { Spot } from '../street/spot'
import type { StreetMaterial } from '../street/street-parts'

/** Two slopes over a hut whose gables look to the front and back; half is the width up to the walls, depth that of the hut */
export function addSpotGable({ spot, half, depth, eaves, rise, over, material, colour, trim, gable }: { spot: Spot; half: number; depth: number; eaves: number; rise: number; over: number; material: StreetMaterial; colour: Color; trim: Color; gable: { material: StreetMaterial; colour: Color } }) {
  const [w, d] = [half + over, depth / 2 + over]
  const low = eaves - (rise / half) * over
  const top = eaves + rise
  for (const lift of [0.06, 0]) {
    const isUnder = lift === 0
    const look = { material: isUnder ? 'boards' : material, colour: isUnder ? trim : colour } satisfies { material: StreetMaterial; colour: Color }
    const [front, back] = isUnder ? [-d, d] : [d, -d]
    spot.quad({ ...look, corners: [[w, low + lift, front], [w, low + lift, back], [0, top + lift, back], [0, top + lift, front]] })
    spot.quad({ ...look, corners: [[-w, low + lift, back], [-w, low + lift, front], [0, top + lift, front], [0, top + lift, back]] })
  }
  for (const side of [-1, 1]) {
    // gable boards are pulled out of the slope line
    const line: [number, number][] = [[0, top + 0.07], [side * w, low + 0.07], [side * w, low - 0.07], [0, top - 0.07]]
    if (side > 0) line.reverse()
    for (const at of [-d, d - 0.03]) spot.slab({ material: 'boards', outline: line, from: at, to: at + 0.03, colour: trim })
  }
  spot.slab({ ...gable, outline: [[-half, eaves], [half, eaves], [0, top]], from: -depth / 2, to: depth / 2, colour: gable.colour })
  spot.tube({ material: 'metal', path: [[0, top + 0.05, -d], [0, top + 0.05, d]], radii: [0.06, 0.06], sides: 6, colour })
}
