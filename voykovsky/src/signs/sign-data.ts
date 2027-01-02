import type { Mansard, MeasuredFront } from '../world/measured-front'
import type { WindowDisplay } from '../world/window-display'

/** Text, colour and font */
export type Run = [string, string, FontName]
export type FontName = 'sans' | 'mont' | 'narrow' | 'heavy' | 'script' | 'brush' | 'round' | 'serif' | 'soft'
export type WindowTrade = 'food' | 'wine' | 'pharmacy' | 'clothes' | 'cafe' | 'flowers' | 'service' | 'goods'
type Construction = 'letters' | 'channel' | 'fascia' | 'box' | 'panel' | 'wood' | 'blade' | 'plate' | 'glass' | 'film' | 'roof' | 'awning'

/** One sign on a wall, made by scripts/bake-signs.py */
export interface WallSign {
  id: string
  building: string
  /** Counts the buildings that share one number */
  part: number
  /** Edge of the footprint and metres from its first point */
  edge: number
  at: number
  /** Height of its middle above the ground */
  y: number | null
  size: [number, number]
  make: Construction
  shape?: 'dome' | 'tunnel' | 'slope' | 'tent' | 'kiosk' | 'round'
  back?: string
  /** Colour of the edges of raised letters */
  side?: string
  outline?: string
  /** Thickness of raised letters */
  deep?: number
  /** Distance from the wall when the sign stands on a strip or frame */
  stand?: number
  lines?: Run[][]
  /** Brightness at night, 0 for a sign without light */
  glow?: number
  look: 'photo' | 'guess'
  /** Its place was read from a photo, not from a map */
  isPhoto: boolean
  isPlaced: boolean
  window: WindowTrade | null
  /** Metres to each side that belong to this shop, if it is wider than usual */
  windowReach?: number
  /** What stands behind its panes; shown in places whose place.json asks for displays */
  display?: WindowDisplay
  /** Names of windowPosters on its panes from left to right, instead of the invented ones */
  posters?: string[]
  /** Opens and closes at these hours, on so many days a week */
  hours: [number, number, number] | null
}

/** Rectangle, circle, polygon, text or grey lines in shares of the board, see sign-posters.json */
export type Shape =
  | ['r', number, number, number, number, string, string?]
  | ['c', number, number, number, string]
  | ['p', string, number[]]
  | ['t', string, number, number, number, string, FontName, 'l' | 'c' | 'r', number]
  | ['lines', number, number, number, number, number, string]

/** Poster, kiosk sign or guide board on an object of the street */
export interface Board {
  id: string
  x: number
  z: number
  angle: number
  /** Metres to the right, up and out of the front of the object */
  spot: [number, number, number]
  turn?: number
  size: [number, number]
  structure?: 'gantry' | 'stele' | 'standing' | 'roof-letters' | 'notice' | 'post' | SidewalkStructure
  /** Height above zero from which spot counts, for what hangs on a house, else the ground */
  level?: number
  /** Colour of the frame or the back of a sidewalk board */
  frame?: string
  post?: boolean
  both?: boolean
  case?: boolean
  glow: number
  art: Shape[]
}

/** Folding board, beach flag, glazed case on two posts, frame on one foot, cloth on a wall or railing, flat case on a wall, pillar with a cap */
export type SidewalkStructure = 'a-board' | 'beach-flag' | 'showcase' | 'stand' | 'cloth' | 'wall-case' | 'pillar'

/** Poster or film on a shop window; at says where on the pane it hangs */
export interface WindowPoster { size: [number, number]; at: 'left' | 'right' | 'middle' | 'foot' | 'top'; art: Shape[] }

export interface SignData { walls: WallSign[]; boards: Board[]; fronts: MeasuredFront[]; mansards: Mansard[]; windowPosters?: Record<string, WindowPoster> }

/** Width and closed outlines as x, y, x, y in thousandths of the font size */
export type Glyph = [number, number[][]]
export type GlyphData = Record<FontName, { cap: number; glyphs: Record<string, Glyph>; pairs: Record<string, number>; rims?: Record<string, Glyph> }>
