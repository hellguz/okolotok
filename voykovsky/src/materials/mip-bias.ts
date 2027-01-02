import { uniform } from 'three/tsl'

/** Added to the mipmap level of scans while fewer pixels are drawn than shown, so that temporal upscaling has fine detail to collect; negative is sharper */
export const mipBias = uniform(0)
