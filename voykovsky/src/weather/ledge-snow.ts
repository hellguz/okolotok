import type { Ledge } from './find-ledges'

/** A narrow or small top as it sticks out of its wall. wall is the direction away from a wall close behind it, as an angle above 0; a flush one touches that wall with its side from the third corner to the fourth */
export interface OpenLedge { ledge: Ledge; wall: number | undefined; isFlush: boolean }

/** The metres of snow on such a top, and how high it lies above the ground */
export interface LedgeSnow extends OpenLedge { metres: number; above: number }
