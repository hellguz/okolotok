import type { Face } from '../../geometry/face'
import type { Layers } from '../facade-job'

/** One wall of a village house and the geometry it is drawn into */
export interface WallJob { layers: Layers; face: Face }

/** Walls of a village house: round logs, level painted boards, red or white brick, plastic siding, plaster */
export type VillageWall = 'log' | 'boards' | 'redBrick' | 'whiteBrick' | 'siding' | 'plaster' | 'facing'

/** broken is the roof with two pitches a side over a lived-in attic, lean a single pitch */
export type VillageRoofForm = 'gable' | 'broken' | 'hip' | 'lean'

export type VillageRoofSkin = 'clayTile' | 'profiledSheet' | 'waveSheet' | 'roofMetal'

/** A private house (area.json, building.village); wall and roof colours, levels and height up to the eaves are those of the building */
export interface VillageHouse {
  wall: VillageWall
  roof: { form: VillageRoofForm; skin: VillageRoofSkin; /** Height of the ridge above the eaves, usually from the width */ rise?: number }
  /** Boards around the windows: carved or plain, none leaves the bare reveal */
  frames?: 'carved' | 'plain' | 'none'
  frameColour?: string
  /** Second colour of carved boards */
  inlay?: string
  shutters?: string
  /** Colour and boards of the gable, usually those of the wall */
  gable?: string
  /** Gables of another material than the walls, such as siding over brick */
  gableSkin?: VillageWall
  /** Closed entrance room with small panes, or a roof on posts over the steps */
  porch?: 'glazed' | 'open' | 'none'
  porchColour?: string
  /** Index of the ring edge that looks at the street; the first street edge when left out */
  front?: number
  /** Share of old wooden windows, 0 for new plastic ones */
  oldWindows?: number
  plinth?: string
  /** Yellow gas riser with its box on the front */
  gas?: boolean
  dish?: boolean
  chimneys?: number
  /** Text of the blue plate at the front corner, such as "Колхозный пр., 10" */
  plate?: string
  /** Walls of the lower extensions where they differ */
  extension?: { wall: VillageWall; colour: string }
}
