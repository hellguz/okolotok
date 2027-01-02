import { property } from 'three/tsl'

/** Share of the ground at this point that fallen leaves hide; add-leaves.ts sets both, add-frost.ts reads them */
export const leafCover = property('float', 'leafCover')
/** How white full frost makes these leaves here, 0-1 */
export const leafCrust = property('float', 'leafCrust')
