import { uniform } from 'three/tsl'

/** Share of a drawn pixel that twigs and wires are at least wide. 1 unless fewer pixels are drawn than shown and the upscaling collects the lines from several frames (config.upscaling.lines), which keeps them as thin as with every pixel drawn */
export const linePixel = uniform(1)
