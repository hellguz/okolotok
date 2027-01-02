import type { Layer } from './facade-job'

/** Coloured part of a wall that stands out by its depth: pilaster, cladding, sign band or strip; heights are metres above the pavement in front of it */
export interface FrontPanel { at: [number, number]; y: [number, number]; colour: string; skin?: Layer; depth?: number }

/** Shop window or door of a measured front; heights are metres above the pavement in front of it */
export interface FrontHole {
  at: [number, number]
  /** A door without a sill starts at the pavement */
  y: [number | null, number]
  /** Glass by default; a leaf is a solid door, a gate a roller shutter, a board closes the hole with a flat sheet, a recess leads to a door deep in the wall */
  kind: 'window' | 'door' | 'leaf' | 'gate' | 'board' | 'recess'
  /** Colour of the frame, the leaf or the sheet */
  frame?: string
  /** Panes side by side and above each other, where photos show them */
  panes?: [number, number]
  /** Printed foil on the lower share of the panes */
  film?: { colour: string; share: number }
  hasBars?: boolean
  /** Frame of plaster with a small cornice on top, which starts at high */
  portal?: { colour: string; wide: number; high: number }
  canopy?: { kind: 'glass' | 'sheet'; colour: string; y: number; depth: number }
  /** A staircase or a flat lies behind it, not a shop */
  isHome?: boolean
}

/** Ground floor of one wall as photos show it, made by scripts/bake-signs.py from data/reference/shop-walls.json; at is measured in metres from the first point of the edge */
export interface MeasuredFront {
  building: string
  /** Counts the buildings that share one number */
  part: number
  edge: number
  wall: string
  skin: Layer
  /** Colour of the frames that name none */
  frame: string
  /** Its height counts from the pavement */
  plinth: { colour: string; height: number }
  /** Upper edge above the pavement in front of its middle; without it the front ends with its storey */
  top?: number
  /** How far the front stands out before the wall, with a flat roof on it */
  gallery?: { depth: number; roof: string }
  /** All heights count from the pavement in front of the middle, for a front that does not step with the street */
  isLevel?: boolean
  panels: FrontPanel[]
  holes: FrontHole[]
}

/** Steep roof skin around a whole building, from its eaves to its upper edge; both are heights above its ground level */
export interface Mansard { building: string; part: number; colour: string; low: number; high: number; out: number; back: number }
