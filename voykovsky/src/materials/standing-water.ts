import { property } from 'three/tsl'

/**
 * Water on the ground at this point, all in one place for whatever changes it: add-water.ts sets the four and paints from them, laySnow and ice may change them in between.
 * Share is 0 dry to 1 water, 0 on everything that is not ground
 */
export const standingWater = property('float', 'standingWater')
/** Metres of water above the ground, below 0 the metres by which it stays under it */
export const waterDepth = property('float', 'waterDepth')
/** Normal of the surface of the water in the world, with its waves */
export const waterNormal = property('vec3', 'waterNormal')
/** Share of water that stands in the hollows of trodden or driven snow and hides it, 0-1; lay-snow.ts sets it */
export const snowWater = property('float', 'snowWater')
/** Share of the light on that water which it mirrors; lay-snow.ts sets it */
export const snowWaterMirrors = property('float', 'snowWaterMirrors')
/** Share of the light on the ground that is mirrored by water as a level sheet: 1 in puddles, less on wet asphalt. mirror-in-water.ts draws the mirrored picture there */
export const mirrorShare = property('float', 'mirrorShare')
