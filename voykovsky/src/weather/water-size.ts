import { areaSize } from '../place/area-size'

/** The water maps of scripts/bake-water.py: metres per cell and cells across of the ground, whose map of the flow is half as fine */
export const waterMap = { cell: 0.5, columns: areaSize.halfX * 4, rows: areaSize.halfZ * 4, ...areaSize }
/** Numbers in the shared buffer: first all cells of the ground, then those of the flow, then as many of its course */
export const waterCells = waterMap.columns * waterMap.rows
export const flowCells = waterCells / 4
/** Seconds and metres after which the bytes of the course begin again, and metres up to which it tells the way to a wheel */
export const courseRange = { seconds: 16, metres: 8, wheel: 2 }
/** What the bytes 0 and 255 stand for, in metres: depth of a full puddle, and height of the water in a flood above the ground before it rises */
export const puddleRange = { from: -0.06, to: 0.09 }
export const floodRange = { from: -0.16, to: 0.12 }
