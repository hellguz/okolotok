import type { Color } from 'three/webgpu'
import type { Face } from '../geometry/face'
import type { WindowTrade } from '../signs/sign-data'
import type { WindowDisplay } from './window-display'

export type { WindowTrade }

/** One shop window or shop door; glass is its distance from the wall face, a shut one has none */
export interface ShopFront { u0: number; u1: number; low: number; high: number; isDoor: boolean; glass: number; isShut?: boolean }

/** What a facade tells the signs about its wall; heights are world heights, u runs along the face */
export interface SignWall {
  /** The wall that carries signs, which stands out in front of a gallery */
  face: Face
  /** Free strip above the shop windows */
  bandLow: number
  bandHigh: number
  /** How far the strip itself stands out */
  bandDepth: number
  /** Paint of the strip, if it has its own */
  bandColour?: Color
  /** Edge of the roof */
  top: number
  fronts: ShopFront[]
  /** The wall is known from photos, so that signs hang exactly where these show them */
  isMeasured?: boolean
  /** Pieces of the wall known from photos, beside others that follow the pattern: photo signs there hang exactly where these show them */
  measuredSpans?: number[][]
  /** Height from which all signs of a level front count */
  level?: number
  /** Height of the floor above the shops: a photo sign that hangs higher keeps its place */
  upstairs?: number
  /** Fields that stand out from a measured wall */
  panels: { u0: number; u1: number; low: number; high: number; depth: number }[]
  /** Downpipes that signs keep clear of */
  pipes: number[]
  /** The shop signs bring the awnings of this building */
  hasAwnings: boolean
  /** Foot and top of a wall that leans outwards, as height and distance */
  lean?: [number, number, number, number]
  /** Shops of this wall, for what lies behind the glass and the hour at which they close, 24 for never */
  trades: { u: number; reach: number; window: WindowTrade; until: number; display?: WindowDisplay }[]
}
