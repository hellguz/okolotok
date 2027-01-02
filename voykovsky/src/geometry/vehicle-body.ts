import type { Knot } from './interpolate-knots'

/** Height from which a row of the shell belongs to a detail level: 0 only near, 1 also middle, 2 also far */
export type RowLevel = 0 | 1 | 2

/** Depth along x and share across z of a rounded front or rear corner, and how far the middle stands out, at one height */
export interface PlanKnot { y: number; bow: number; depth: number; across: number }

/** A pane or a pressed panel seen from the side: x and height of its corners */
export type Outline = [number, number][]

/** Invented faces and tails of passenger cars */
export type CarFace = 'slot' | 'slim' | 'bars' | 'mesh' | 'round' | 'square'
export type CarTail = 'block' | 'wedge' | 'pillar'

/** Dimensions of one generic vehicle in metres: x points forward, y up from the ground, z to the side */
export interface VehicleBody {
  kind: 'van' | 'car'
  /** Drawing of the front and of the tail lamps, for passenger cars */
  face?: CarFace
  tail?: CarTail
  /** Front of a van that has not the usual one: a high bonnet with a deep grille, or a flat nose with round lamps */
  nose?: 'bonnet' | 'loaf'
  /** Bright bars across nose and tail instead of painted bumpers */
  hasSteelBumpers?: boolean
  /** Metres above the lower edge up to which bumpers, sills and wheel arches are black plastic */
  cladding?: number
  hasRoofRails?: boolean
  length: number
  width: number
  wheel: { radius: number; rim: number; front: number; rear: number; arch: number; spokes?: number }
  /** Horizontal slices: x of the front and rear on the centre line and half width, each by height */
  front: Knot[]
  rear: Knot[]
  side: Knot[]
  frontPlan: PlanKnot[]
  rearPlan: PlanKnot[]
  /** Metres by which the waist and the roof rise or sink along x; everything else of the body stays level */
  lift?: { waist: Knot[]; roof: Knot[] }
  /** Heights where the sheet metal has a sharp edge */
  creases: number[]
  /** Sharp edges of the tail only, where the sides and the front run on smoothly */
  tailCreases?: number[]
  /** Rows of the shell with the detail level that still needs them */
  rows: [number, RowLevel][]
  /** Height of the bonnet's leading edge, of the windscreen's foot and of its upper edge */
  bonnet: number
  screen: { foot: number; top: number }
  roofCrown: number
  panes: { door: Outline; quarter: number; middle: Outline; rear: Outline }
  /** All side windows lie in one dark band */
  hasWindowBand: boolean
  /** x where the cabin ends, by default just before the tail */
  cabinEnd?: number
  /** Part of the side and tail that can be closed sheet metal instead of glass */
  blind: { from: number; to: number; low: number; high: number }
  /** Door gaps along x: front door, sliding door, end of the sliding door */
  doors: [number, number, number]
  rail: number
  strip: [number, number]
  bumper: { front: number; rear: number }
  grille: { low: number; high: number }
  lamps: { front: { inner: number; reach: number; low: number; high: number }; rear: { inner: number; reach: number; low: number; high: number } }
  plates: { front: number; rear: number }
  mirror: { height: number; depth: number; width: number }
  seats: number[]
}

/** One build of a body; all builds share the body's texture */
export interface VehicleBuild { name: string; share: number; raise: number; glazedTo: number; hasRearGlass: boolean; bulkhead?: number }
