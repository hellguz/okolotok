import type { Point2 } from '../area'
import type { WindowDisplay } from '../window-display'

/** Place on a front: metres to the right seen from outside, metres up from the level 0 of the landmark, metres out of the front */
export type Spot = [number, number, number]

/** A building that is modelled from photos piece by piece; written by scripts/landmarks and read from area.json */
export interface Landmark {
  id: string
  name: string
  /** World position of the middle of the main front, and the world height of its level 0 */
  origin: Point2
  base: number
  /** World directions along the main front to the right, seen from outside, and out of it */
  right: Point2
  out: Point2
  /** Surface and colour by the names that pieces use */
  finishes: Record<string, Finish>
  windows: Record<string, WindowStyle>
  /** Drawings that railings repeat */
  patterns: Record<string, Stroke[]>
  fronts: LandmarkFront[]
}

export interface Finish { skin: string; colour: string }

/** Pieces that share one plane; line holds its left and right end as [right, out] from the main front */
export interface LandmarkFront { line: [Point2, Point2]; pieces: LandmarkPiece[] }

/** Bar of a repeated drawing, in shares of the width of a cell and of its height */
export interface Stroke { path: number[][]; radius: number }

/** What stands in a hole, from the sill up; sizes in metres */
export interface WindowStyle {
  finish: string
  /** Width of the outer frame, of the frame of a leaf, of a glazing bar and of the bars between fields */
  frame: number
  leaf: number
  bar: number
  transom: number
  fields: WindowField[]
  /** Bars in an arched head: rays from the middle of its foot, and rings as shares of the radius */
  fan?: { rays: number; rings: number[]; finish?: string }
  room: 'home' | 'stairs' | 'shop' | 'office' | 'empty'
  /** What stands behind a shop window */
  display?: WindowDisplay
}

/** One storey of leaves; share is its part of the height below the arch */
export interface WindowField { share: number; leaves: number; cols: number; rows: number; kind: 'glass' | 'panel' | 'lattice'; finish?: string }

export type LandmarkPiece =
  | WallPiece | RusticPiece | CornicePiece | TrimPiece | TurnedPiece | BallPiece | BoxPiece | PrismPiece | SlabPiece | PlanePiece
  | TilesPiece | WindowPiece | BarPiece | RailingPiece | GarlandPiece | LettersPiece | LampPiece | FlagPiece | ShelterPiece | SkinPiece

/** Flat wall with holes whose sides go in by reveal */
export interface WallPiece { kind: 'wall'; outline: number[][]; holes?: number[][][]; d?: number; reveal: number; finish: string }
/** Banded ashlar between u0, u1, y0, y1 with grooves at the heights of joints, leaving out rectangular holes */
export interface RusticPiece { kind: 'rustic'; rect: number[]; holes: number[][]; joints: number[]; d?: number; groove: number; gap: number; reveal: number; finish: string }
/** Profile [out, y] from the bottom to the top along a line [u, d] in plan, open to its left */
export interface CornicePiece { kind: 'cornice'; path: number[][]; shape: number[][]; finish: string; isClosed?: boolean }
/** Profile [side, out] along a line [u, y] on the front; side grows to the left of the line */
export interface TrimPiece { kind: 'trim'; path: number[][]; shape: number[][]; finish: string; isClosed?: boolean }
/** Body turned on a lathe: shape holds [radius, height above at] from the bottom to the top; flat squeezes it towards the front */
export interface TurnedPiece { kind: 'turned'; at: Spot; shape: number[][]; sides: number; turn?: number; flat?: number; finish: string }
export interface BallPiece { kind: 'ball'; at: Spot; size: Spot; finish: string }
export interface BoxPiece { kind: 'box'; min: Spot; max: Spot; finish: string }
/** Outline [u, y] pulled out from d0 to d1 */
export interface PrismPiece { kind: 'prism'; outline: number[][]; holes?: number[][][]; d: [number, number]; finish: string }
/** Outline [u, d] pulled up from y0 to y1 */
export interface SlabPiece { kind: 'slab'; outline: number[][]; holes?: number[][][]; y: [number, number]; finish: string }
/** Nothing to see: the four corners, in order, of the underside of a porch or awning, which darkens what is below */
export interface ShelterPiece { kind: 'shelter'; corners: Spot[] }
/** Flat convex piece of a roof, counter-clockwise from outside; its first edge is the eaves */
export interface PlanePiece { kind: 'plane'; points: Spot[]; finish: string }
/** Smooth surface through rows of spots, each row to the right seen from outside and the next row above it; isClosed joins the ends of every row, isFaceted shades every cell flat. With a turn it is ground, whose pattern lies level in metres however the rows run, its rows turned by so many degrees from east to south */
export interface SkinPiece { kind: 'skin'; rows: Spot[][]; isClosed?: boolean; isFaceted?: boolean; turn?: number; finish: string }
/** Joints of square slabs of the length size in front of a wall, wide by joint, leaving out rectangular holes; some slabs have the colour stain, by their share */
export interface TilesPiece { kind: 'tiles'; rect: number[]; holes: number[][]; size: number; joint: number; finish: string; stain?: { finish: string; share: number } }
/** Glazing in a hole; rise is the height of an arched head within rect, d the plane of the glass */
export interface WindowPiece { kind: 'window'; rect: number[]; d: number; style: string; rise?: number }
export interface BarPiece { kind: 'bar'; path: Spot[]; radius: number | number[]; sides?: number; finish: string }
export interface RailingPiece { kind: 'railing'; from: Spot; to: Spot; height: number; count: number; pattern: string; finish: string }
/** Bundle of leaves hanging along [u, y] */
export interface GarlandPiece { kind: 'garland'; path: number[][]; d: number; radius: number | number[]; isClosed?: boolean; finish: string }
export interface LettersPiece { kind: 'letters'; text: string; rect: number[]; d: [number, number]; colour: string }
/** Light of a lantern: the middle of its glass, its size and its height above the floor */
export interface LampPiece { kind: 'lamp'; at: Spot; size: Spot; height: number; colour: string }
/** Cloth hanging from a slanted pole with stripes along it */
export interface FlagPiece { kind: 'flag'; foot: Spot; tip: Spot; width: number; length: number; colours: string[] }
