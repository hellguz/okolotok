import { uniform } from 'three/tsl'

/** 1 while blades stand around the viewer, so that the ground between them lies in their shade; previews without blades leave it at 0 */
export const grassShade = uniform(0)
