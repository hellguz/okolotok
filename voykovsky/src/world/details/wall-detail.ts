import type { Point2 } from '../area'
import type { RoomKind } from '../add-window-unit'
import type { Layer } from '../facade-job'
import type { WindowAge, WindowType } from '../plan-window'

/** Metres along the face, world height and metres in front of the wall */
export type Spot = [number, number, number]

interface Look { colour: string; layer?: Layer }

/** Round pipe: bend is the radius of its corners, without it they are mitred like sheet metal; collars is the length of its sheet metal pieces, brackets the distance of its hooks, dent holds two heights and the depth as a share of the radius, cap is the radius of a flat hat on its end */
export interface PipeDetail extends Look { kind: 'pipe'; path: Spot[]; radius: number; bend?: number; collars?: number; brackets?: number; dent?: Spot; cap?: number }

/** Sheet roof given by two spots on the wall and the two below them on the free edge, in the same direction; wave holds depth and length of the ribs, droop is the height of the strip bent down at the free edge, tears are places along that edge as a share of its length with the height that hangs down there (negative: missing) */
export interface CanopyDetail extends Look { kind: 'canopy'; corners: [Spot, Spot, Spot, Spot]; wave?: Point2; droop?: number; tears?: Point2[]; frame?: string }

/** Square steel bars, each from one spot to another */
export interface BarsDetail extends Look { kind: 'bars'; lines: number[][]; size: number }

/** Two rails with thin upright bars between them; outline holds the lower and then the upper rail */
export interface RailingDetail extends Look { kind: 'railing'; corners: [Spot, Spot, Spot, Spot]; pitch: number; size: number }

/** Panels of flat level bars with bent uprights welded between them; cell is the distance of the short and of the level ones, size their width */
export interface LatticeDetail extends Look { kind: 'lattice'; corners: [Spot, Spot, Spot, Spot]; cell: Point2; size: number }

/** Parapet, platform or step beside a wall */
export interface BlockDetail extends Look { kind: 'block'; at: Point2; y: Point2; d: Point2 }

export interface StairsDetail extends Look { kind: 'stairs'; at: Point2; y: Point2; d: Point2; steps: number; isDown?: boolean }

/** Plaster that has fallen off, or a dark opening: a spot on a flat surface; ragged is the share by which its edge is torn, rim the colour of the broken edge around it */
export interface PatchDetail extends Look { kind: 'patch'; outline: Spot[]; ragged?: number; rim?: string }

/** Flush steel door in a hole of the wall; handle is the end of the leaf with the lever, d its place behind the wall */
export interface DoorDetail extends Look { kind: 'door'; at: Point2; y: Point2; handle: 'left' | 'right'; d?: number }

/** Board across the wall on two brackets, the upper part in another colour */
export interface HangingSignDetail { kind: 'hangingSign'; at: number; y: Point2; d: Point2; text: string; colour: string; top: string; split: number }

/** Long board flat on the wall */
/** d is the place of its back in front of the wall, 0 by default */
export interface BoardDetail { kind: 'board'; at: Point2; y: Point2; text: string; colour: string; d?: number }

export interface CableDetail extends Look { kind: 'cable'; path: Spot[]; sag: number }

/** Moulding along the wall; profile holds height and depth from top to bottom, mitred is set at a corner that another ledge continues, uneven is how far hand-made parts leave the straight line */
export interface LedgeDetail extends Look { kind: 'ledge'; at: Point2; profile: Point2[]; gaps?: Point2[]; mitred?: 'left' | 'right'; uneven?: number }

/** Strip of ground between the wall and a kerb; every spot on the kerb has one beside the wall. kerbHeight is its height above the road, used by scripts/fine_ground.py */
export interface PavementDetail extends Look { kind: 'pavement'; path: Spot[]; outline: Spot[]; kerb: string; kerbHeight?: number }

export interface FlagDetail { kind: 'flag'; path: Spot[]; colours: string[]; size: Point2 }

/** Edge of painted wall: height of the paint and how far it runs over at most */
export interface PaintDetail extends Look { kind: 'paint'; at: Point2; y: number; spill: number }

/** Slab with a sheet parapet; y is the top of the slab */
export interface BalconyDetail { kind: 'balcony'; at: Point2; y: number; d: number; front: string; sides: string; slab: string; height: number }

/** Dirt or water marks along a line, see Traces */
export interface StainDetail { kind: 'stain'; line: [Spot, Spot]; up?: number; down?: number; side: number; strength: number; damp?: number; ends?: number }

/** Small floodlight on a bracket, at is its middle on the wall; size holds width, height and depth */
export interface LanternDetail extends Look { kind: 'lantern'; at: Spot; size: Spot }

/** Lamp that lights a door after dark; at is its middle along the wall, y its height, floor that of the ground and d the wall face behind it */
export interface DoorLampDetail { kind: 'doorLamp'; at: number; y: number; floor: number; d: number; wall: string }

/** Bent sheet over an arch: y holds its height at the ends and in the middle, drop is the height of the strip at the free edge, scallop how far its teeth hang down, ink the colour of the letters */
export interface ArchedAwningDetail extends Look { kind: 'archedAwning'; at: Point2; y: Point2; d: Point2; drop: number; scallop?: number; text?: string; ink?: string }

/** Pillar like an old trunk, chains are the heights of chains round it */
export interface CarvedPillarDetail extends Look { kind: 'carvedPillar'; at: number; y: Point2; d: number; radius: number; chains?: number[]; chainColour?: string }

/** Courses of raised blocks or slabs: courses hold the lower and upper edge of each, length is that of one block, stagger the share by which every course is shifted, d the depth of the wall side and of the front, tone how much the blocks differ; cuts are openings as u0, u1, y0, y1, to which facade_details.py adds the holes of the wall */
export interface MasonryDetail extends Look { kind: 'masonry'; at: Point2; courses: Point2[]; length: number; stagger?: number; joint: number; bevel: number; d: Point2; tone?: number; cuts?: number[][] }

/** Black sheet canopy with flat wings and a raised middle: y holds both heights, fringe is the length of its lace and bracket the height of the forged brackets */
export interface WroughtCanopyDetail extends Look { kind: 'wroughtCanopy'; at: Point2; y: Point2; d: number; fascia: number; fringe?: number; bracket: number }

/** Forged window grille, bulge is how far it bellies out */
export interface GrilleDetail extends Look { kind: 'grille'; at: Point2; y: Point2; d: number; pitch: number; bulge?: number }

/** Stone balcony on scrolled consoles; y is the top of the slab, colour that of the parapet, stone that of slab and consoles */
export interface ConsoleBalconyDetail extends Look { kind: 'consoleBalcony'; at: Point2; y: number; d: number; height: number; stone: string; consoles: number; glazed?: { height: number; age: WindowAge; roof?: string } }

/** Windows round a balcony from the parapet up; without panes and sidePanes the number is guessed, colour is that of the frames */
export interface GlazingDetail { kind: 'glazing'; at: Point2; y: Point2; d: number; age: WindowAge; panes?: number; sidePanes?: number; colour?: string; roof?: string }

/** Outdoor unit, at and y are its middle; size holds width, height and how far it stands out, fans their number side by side */
export interface AirConditionerDetail { kind: 'airConditioner'; at: number; y: number; size?: Spot; fans?: number }

export interface DishDetail extends Look { kind: 'dish'; at: number; y: number; radius: number; /** Metres in front of the wall, negative on the roof behind it */ d?: number }

/** Raised letters without a board between the near and far distance of d, or on a slanting surface given by its corners */
export interface LettersDetail extends Look { kind: 'letters'; at?: Point2; y?: Point2; d?: Point2; corners?: [Spot, Spot, Spot, Spot]; text: string }

/** Forged console with a small lantern at its end, y holds its lower and upper end */
export interface WroughtLampDetail extends Look { kind: 'wroughtLamp'; at: number; y: Point2; d: number }

/** Round sign across the wall, d is the distance of its middle */
export interface DiscDetail extends Look { kind: 'disc'; at: number; y: number; d: number; radius: number; text: string }

export interface StarReliefDetail extends Look { kind: 'starRelief'; at: number; y: number; radius: number }

export interface BalustradeDetail extends Look { kind: 'balustrade'; at: Point2; y: Point2; d: Point2 }

/** Part of the wall that stands back behind it (d below 0) or before it, with its windows; the depths of all other objects still count from the wall itself */
export interface SetBackDetail { kind: 'loggia' | 'projection'; at: Point2; y: Point2; d: number; colour?: string }

/** Stepped frame of an arched gate: at and y are its outer edge, opening its inner one; spring is where the round head starts and crown the top of the opening. It stands out by d and steps back to recess behind the wall */
export interface ArchMouldingDetail extends Look { kind: 'archMoulding'; at: Point2; y: Point2; opening: Point2; spring: number; crown: number; steps: number; d: number; recess?: number }

export type WallDetail = DoorLampDetail | ArchMouldingDetail | SetBackDetail | LettersDetail | WroughtLampDetail | DiscDetail | StarReliefDetail | BalustradeDetail | GlazingDetail | MasonryDetail | WroughtCanopyDetail | GrilleDetail | ConsoleBalconyDetail | AirConditionerDetail | DishDetail | ArchedAwningDetail | CarvedPillarDetail | StainDetail | LanternDetail | PipeDetail | CanopyDetail | BarsDetail | RailingDetail | LatticeDetail | BlockDetail | StairsDetail | PatchDetail | DoorDetail | HangingSignDetail | BoardDetail | CableDetail | LedgeDetail | PavementDetail | FlagDetail | PaintDetail | BalconyDetail

/** Fixed glazing in the opening of a door, d is the depth of its glass */
export interface DoorLight { at: Point2; y: Point2; d?: number }

/** Opening in a level; isDoor leaves it to a door, trim is the width of a flat frame around it, arch the colour of the wall around an arched head, which is half round without a rise, lights fixed panes above or beside the door, cells the panes of the window as shares of its width and height: u0, u1, y0, y1 */
export interface WallHole { at: Point2; y: Point2; isDoor?: boolean; hasSill?: boolean; type?: WindowType; age?: WindowAge; room?: RoomKind; trim?: number; arch?: string; rise?: number; reveal?: string; lights?: DoorLight[]; cells?: number[][] }

/** Level of a wall with the holes that photos show */
export interface WallRow { y: Point2; isBase?: boolean; skin?: Layer; colour?: string; holes: WallHole[] }

/** Wall that is built from measured photos instead of a pattern (data/reference/facade-details.json); outside span the pattern goes on. With ownBands its items hold all cornices and belts, so that those of the building stop there */
export interface MeasuredWall { ring: number; edge: number; span: Point2; wall: string; base: string; reveal: string; baseReveal: string; sill?: string; skin?: Layer; crown?: string; ownBands?: boolean; rows: WallRow[]; items: WallDetail[] }
