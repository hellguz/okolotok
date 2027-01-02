import type { Point2 } from '../area'

/** Ends of a cross-section: the edge to the right of the walking direction, the one to its left and the height of the top */
export type RailwaySection = number[]

/** sleeperSpans and detail are metres along the points; fine parts of the rails are only drawn within detail */
export interface RailwayTrack { points: Point2[]; sleepers: 'wood' | 'concrete'; isMain: boolean; sleeperSpans: Point2[]; detail: Point2 }

/** Where a branch leaves its track: at is the tip of the blades, angle the way of the branch, hand 1 when it turns right; bearers are x, z, angle and half length */
export interface RailwaySwitch { at: Point2; angle: number; hand: number; frog: Point2; bearers: number[][]; isWood: boolean }

/** What a platform is paved with: bands count from the edge at the track inwards, as metres to their far side, of poured concrete or else small stones; without a strip there are no ribbed tiles for the blind */
export interface PlatformLook { bands: { to: number; colour: string; isConcrete?: boolean }[]; strip?: { from: number; to: number; colour: string }; paving: string }

/** faces tells for both edges whether trains stop there; canopies are x, z, angle and length; look is left out where the platform is the usual one */
export interface RailwayPlatform { look?: PlatformLook; kind: 'high' | 'low'; name: string; sections: RailwaySection[]; faces: [boolean, boolean]; canopies: number[][] }

/** columns are x, z, angle, height of their top and half the width of the pair; screens over the wires are x, z, angle and length */
export interface RailwayFootbridge { deck: RailwaySection[]; flights: { isLanding: boolean; sections: RailwaySection[] }[]; columns: number[][]; screens: number[][] }

/** Gantry over all tracks: its two feet and the middle of each track with a wire */
export interface RailwayPortal { feet: [Point2, Point2]; spots: Point2[] }

/** points are x, z and 1 where a gantry holds the wire */
export interface RailwayWire { points: number[][]; isMain: boolean }

export type RailwaySignal = [x: number, z: number, angle: number, kind: 'mast' | 'dwarf', design: number]

export type TrainModel = 'commuter-head' | 'commuter-car' | 'locomotive' | 'tank' | 'gondola' | 'hopper' | 'box-car'

/** Model, middle and the direction of its front */
export type TrainCar = [model: TrainModel, x: number, z: number, angle: number]

/** at is the middle in metres from the left end of its wall, seen from outside; sill, spring and rise are the heights of the foot, of the start of the arch and of the arch itself. A blind opening may hold a steel door; a niche is narrower at its top. splay is how much narrower the window is than its hole, on each side */
export interface HallOpening { at: number; width: number; sill: number; spring: number; rise: number; kind: 'window' | 'door' | 'blind' | 'steel-door' | 'niche'; splay?: number; lantern?: boolean }

/** Wall of a block with everything that decorates it; pipes are downpipes, clock is the middle and height of a clock, vents the middle and height of a panel with two of them, plinth the height of the white base where it is not the usual one. corners tells whether the wall ends in a corner on its left and right or runs on in the next block, piers are the middles of further columns of corner stones, and a plain wall has one panel and no brackets */
export interface HallSide { openings: HallOpening[]; plinth?: number; corners?: [boolean, boolean]; piers?: number[]; isPlain?: boolean; pipes?: number[]; clock?: Point2; vents?: Point2 }

/** Small gable in a roof: its ends along the hall, its front across it, the heights of its foot and tip */
export interface HallDormer { u: Point2; v: number; foot: number; tip: number }

/** One box of a hall. u counts along the hall and v across it; the frieze runs from course to eaves in rows of panels, pitch is the distance of the brackets, and hasBand puts the white band with teeth of a tower at its foot. Ends of the roof are metres that its top stands back from both ends: 0 is a gable, less than 0 runs on into the next block. crown holds the inner points of a roof that is more than two slopes: metres from the near wall and above the eaves */
export interface HallBlock { u: Point2; v: Point2; base?: number; course: number; eaves: number; rows?: number; pitch?: number; hasBand?: boolean; roof?: { slope: number; overhang: number; ends: Point2; crown?: Point2[]; dormers?: HallDormer[] }; sides: { platform?: HallSide; town?: HallSide; west?: HallSide; east?: HallSide } }

/** panel is the raised field between two brackets, foot the strip under the plinth, reveal the sides of the windows, ridge the metal on hips and ridges, verge the boards of a gable */
export interface HallColours { wall: string; trim: string; panel: string; foot: string; plinth: string; sill: string; reveal: string; roof: string; ridge: string; verge: string; edge: string; soffit: string; bracket: string; pipe: string; frame: string; door: string; steel: string }

/** Historic station of plastered blocks and towers. at is the corner from which u and v count, angle the direction of u; see data/reference/station-hall.json */
export interface RailwayHall { at: Point2; angle: number; base: number; colours: HallColours; blocks: HallBlock[] }

/** Made by scripts/place/railway.py. Heights count from the ground: bed is the top of the gravel, railTop that of the rails; contactHeight counts from the rails and systemHeight from the contact wire to the one that carries it */
export interface Railway {
  bed: number
  railTop: number
  contactHeight: number
  systemHeight: number
  /** corners are x, z and how much of the height of the bed they have */
  ballast: { corners: number[]; triangles: number[] }
  tracks: RailwayTrack[]
  switches: RailwaySwitch[]
  platforms: RailwayPlatform[]
  footbridges: RailwayFootbridge[]
  portals: RailwayPortal[]
  wires: RailwayWire[]
  signals: RailwaySignal[]
  /** x, z and the angle of the doors */
  cabinets: number[][]
  trains: { cars: TrainCar[] }[]
  halls: RailwayHall[]
}
