import { Color, Vector3 } from 'three/webgpu'
import { Spot } from '../street/spot'
import type { StreetParts } from '../street/street-parts'
import { addHallDormer } from './add-hall-dormer'
import { addHallRoof } from './add-hall-roof'
import { addHallWall } from './add-hall-wall'
import type { HallBlock, HallSide, RailwayHall } from './railway'

export type HallPaints = Record<keyof RailwayHall['colours'], Color>

/** Historic station: plastered blocks with arches, a frieze between carved brackets and wide tiled roofs */
export function addHall({ parts, hall: { at: [x, z], angle, base, colours, blocks } }: { parts: StreetParts; hall: RailwayHall }) {
  const hall = new Spot({ parts, origin: new Vector3(x, base, z), angle })
  const paints: HallPaints = { wall: new Color(colours.wall), trim: new Color(colours.trim), panel: new Color(colours.panel), foot: new Color(colours.foot), plinth: new Color(colours.plinth), sill: new Color(colours.sill), reveal: new Color(colours.reveal), roof: new Color(colours.roof), ridge: new Color(colours.ridge), verge: new Color(colours.verge), edge: new Color(colours.edge), soffit: new Color(colours.soffit), bracket: new Color(colours.bracket), pipe: new Color(colours.pipe), frame: new Color(colours.frame), door: new Color(colours.door), steel: new Color(colours.steel) }
  for (const block of blocks) {
    for (const { side, u, v, turn, length, gable } of listWalls(block)) {
      const origin = hall.point([u, 0, v])
      addHallWall({ parts, spot: new Spot({ parts, origin, angle: angle + turn }), angle: angle + turn, block, side, length, gable, paints })
    }
    if (!block.roof) continue
    addHallRoof({ parts, hall, angle, block, roof: block.roof, paints })
    for (const dormer of block.roof.dormers ?? []) addHallDormer({ parts, hall, angle, block, slope: block.roof.slope, dormer, paints })
  }
}

/** The four walls with the corner that is on the left when seen from outside; gable tells in which direction v runs under a sloping top */
function listWalls({ u: [west, east], v: [near, far], sides, roof }: HallBlock): { side?: HallSide; u: number; v: number; turn: number; length: number; gable: number }[] {
  return [
    { side: sides.town, u: west, v: far, turn: 0, length: east - west, gable: 0 },
    { side: sides.platform, u: east, v: near, turn: Math.PI, length: east - west, gable: 0 },
    { side: sides.east, u: east, v: far, turn: Math.PI / 2, length: far - near, gable: roof?.ends[1] === 0 ? -1 : 0 },
    { side: sides.west, u: west, v: near, turn: -Math.PI / 2, length: far - near, gable: roof?.ends[0] === 0 ? 1 : 0 },
  ]
}
