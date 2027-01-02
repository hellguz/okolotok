import { property } from 'three/tsl'

/** Share of the sun that reaches the drawn point, set by the shadows and read by the ambient occlusion */
export const sunlit = property('float', 'sunlit')
