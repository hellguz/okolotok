export type TownStyle = 'oldTown' | 'classicist' | 'gruenderzeit' | 'villa' | 'postwar' | 'modern' | 'outbuilding'
export type WallKind = 'street' | 'yard' | 'plain' | 'party'
export type HeadKind = 'none' | 'ledge' | 'triangle'
export type LineKind = 'eaves' | 'verge' | 'ridge' | 'hip' | 'valley' | 'break'
export type FeatureKind = 'gable' | 'segment' | 'shed' | 'eyebrow' | 'window' | 'cross'

/** One wall; ground has one letter per axis, seen from outside from left to right: W window, D door, G gate, S shop window, E shop entrance, B wall; headed: first axis and number of axes with window heads, all without it; isBare: the others have no surround either; from: first level with windows of a wall over the roof of a neighbour; cladding: what covers the wall from a level up, or up to another, isBare if its windows have no surround */
export interface TownWallPlan { kind: WallKind; axes: number; ground: string; headed?: number[]; isBare?: boolean; from?: number; cladding?: { from: number; to?: number; skin: string; colour: string; isBare?: boolean } }

/** Edge of the roof: x, height above the wall top and z of both ends */
export interface RoofLine { kind: LineKind; points: number[]; slope?: number; isFree?: boolean; isStreet?: boolean }

/** Wall under the end of a roof; triangles hold metres along the edge and height above the wall top, windows u0, u1, y0, y1 */
export interface RoofGable { line: number[]; isFree: boolean; triangles: number[]; windows: number[][] }

/** Dormer, roof window or cross gable; at is the foot of its front on the roof, out the way it looks, size its width and height; a cross gable also has the height of its triangle, the windows of its storey and the kind of window in the triangle; a curved one ends in an arch instead of a triangle, the wall of one that cutsEaves goes up through cornice and gutter, a bare one has no trim around its windows */
export interface RoofFeature { kind: FeatureKind; at: number[]; out: number[]; slope: number; size: number[]; rise?: number; windows?: number; opening?: 'none' | 'round' | 'half'; isCurved?: boolean; cutsEaves?: boolean; isBare?: boolean }

export interface Chimney { at: number[]; along: number[]; size: number[]; height: number; skin: 'brick' | 'plaster'; hasCap: boolean }

/** Everything on a roof but its surface, which is in Building.roof; heights count from the wall top, start is that of the eaves */
export interface TownRoof { skin: string; start: number; isFlat: boolean; lines: RoofLine[]; gables: RoofGable[]; features: RoofFeature[]; chimneys: Chimney[] }

/** House of a German old town as scripts/old_town.py writes it; lengths in metres */
export interface TownDesign {
  style: TownStyle
  skin: string
  frame: string
  panes: 'cross' | 'transom' | 'double' | 'wide'
  plinth: { height: number; colour: string; skin: string }
  /** Height of each level from the ground up */
  floors: number[]
  /** Width, height and height of the sill above the floor */
  window: number[]
  surround: 'none' | 'flat' | 'moulded'
  /** What stands over the windows of each level */
  heads: HeadKind[]
  /** Levels with a string course at their foot */
  belts: number[]
  cornice: { depth: number; height: number; hasDentils: boolean }
  hasQuoins: boolean
  /** Ground floor with grooves like large stones */
  hasBase: boolean
  /** Colour of the shutters, empty without them */
  shutters: string
  door: { colour: string; isArched: boolean; hasCanopy: boolean }
  /** By ring and edge */
  walls: TownWallPlan[][]
  roof: TownRoof
}
