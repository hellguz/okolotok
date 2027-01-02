import { uniform } from 'three/tsl'

/** Width of a shown pixel in drawn ones. 1 unless our own upscaling is on (config.upscaling.isFine), which sets it to the drawn share; what is sized in pixels and smooth enough, such as the points of far lamps, then keeps its size on the screen */
export const shownPixel = uniform(1)
