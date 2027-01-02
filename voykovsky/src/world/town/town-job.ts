import type { Color } from 'three/webgpu'
import type { WallSign } from '../../signs/sign-data'
import type { FacadeJob, Layer } from '../facade-job'
import type { TownDesign, TownWallPlan } from './town-design'

export interface TownColours { wall: Color; base: Color; trim: Color; plinth: Color; frame: Color; door: Color; roof: Color }

/** One wall of an old-town house */
export interface TownJob extends FacadeJob {
  town: TownDesign
  plan: TownWallPlan
  colours: TownColours
  skins: { wall: Layer; plinth: Layer; timber: Layer }
  /** World height where each level starts, and the top of the last one */
  floors: number[]
  /** Levels below the ground floor of the design, on a wall that stands on lower ground */
  lower: number
  /** Shop signs that the data knows on this wall */
  ownSigns: WallSign[]
}

/** Opening in a wall: rect holds u0, u1, y0, y1 with world heights, rise is the height of its arch */
export interface TownHole { kind: 'window' | 'door' | 'gate' | 'shop' | 'entry'; level: number; rect: number[]; rise: number; seed: number }
