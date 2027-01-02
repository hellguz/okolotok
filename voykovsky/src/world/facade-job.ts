import type { Color, Vector3 } from 'three/webgpu'
import type { Face } from '../geometry/face'
import type { MeshBuilder } from '../geometry/mesh-builder'
import type { PlaceSurface } from '../materials/place-surfaces'
import type { Area, Building, WallDesign } from './area'
import type { FacadeStyle } from './facade-styles'
import type { MeasuredFront } from './measured-front'
import type { SignWall } from './sign-wall'
import type { Traces } from './traces'

export type Layer = 'plaster' | 'paintedPlaster' | 'grooved' | 'tile' | 'largeTile' | 'stone' | 'plinth' | 'paintedPlinth' | 'panel' | 'brick' | 'ceramic' | 'paintedCeramic' | 'facing' | 'roughPlaster' | 'granite' | 'plasterTile' | 'mixedCeramic' | 'mosaic' | 'roof' | 'roofMetal' | 'glass' | 'frame' | 'metal' | 'sign' | 'entranceLamp' | 'lightPool' | 'cassette' | PlaceSurface
export type Layers = Record<Layer, MeshBuilder>

/** What stands on one wall; u is measured along the face */
export interface FacadeJob {
  area: Area
  layers: Layers
  building: Building
  style: FacadeStyle
  face: Face
  /** What photos show on this side; without it the style decides */
  side: WallDesign | undefined
  doors: number[]
  /** Collects the lamps above all doors */
  entrances: Entrance[]
  /** Collects shade under roofs and dirt */
  traces: Traces
  /** How dirty the house is: 1 for an old one by a busy street */
  soiling: number
  shops: { u: number; name: string }[]
  /** Places of the shop names in the sign texture */
  signs: Map<string, number[]>
  /** Collects where shop signs fit on this wall, if the building has known ones */
  signWall?: SignWall
  /** Ground floor as photos show it */
  front?: MeasuredFront
  random: () => number
  /** Colour of cornices, surrounds and balustrades */
  accent: Color
  /** One colour for all balcony parapets of a building */
  parapet: Color
  isStreet: boolean
  /** One of the short sides of the block */
  isEnd: boolean
  /** Ways through the building */
  openings: Opening[]
  /** A wall without windows */
  isPlain: boolean
  bottom: number
  top: number
  /** Top of the part of the same building that hides the lower wall, 0 for a free wall */
  party: number
}

/** Lamp above a door: its place, its height above the step and in the world, the colour of its light and the corners of the canopy above it */
export interface Entrance { x: number; y: number; z: number; height: number; colour: Color; canopy?: Vector3[] }

/** Hole in a wall from the ground up to top, which is a world height */
export interface Opening { u0: number; u1: number; top: number; arched: boolean }

/** Colours and finish of one wall */
export interface Finish { wall: Color; skin: Layer; base: Color; baseSkin: Layer; baseLevels: number; crown: Color; plinth: Color; plinthSkin: Layer }

/** One bay of a wall from the foot to the eaves */
export interface Column { index: number; u: number; width: number; letter: string; door: number | undefined; below: number; ground: number }

/** Bays that share one level plinth top */
export interface Foot { from: number; to: number; lowest: number; highest: number; crown: number; below: number }

export interface FacadePlan {
  width: number
  levels: number
  columns: Column[]
  /** Pilaster or strip on every boundary between two bays */
  marks: string[]
  feet: Foot[]
  /** World height where the shop fronts end, -Infinity without them */
  shopTop: number
}
