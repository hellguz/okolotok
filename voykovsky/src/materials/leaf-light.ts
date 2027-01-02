/** Light that passes through a leaf of translucency 1: strength for the sun, and the share the sky adds */
export const sunThrough = 2.4
export const skyThrough = 0.4
/** Sky light left in the heart of a crown, how fast it fades on the way there, and the sunlight left there: casters are sparse and let too much of it in */
export const leafDepth = { least: 0.085, fade: 1.15, sun: 0.75 }
export const needleDepth = { least: 0.35, fade: 1.1, sun: 0.85 }
/** Share of the sky from which clusters count as the outside of the crown */
export const outside = 0.3
/** Leaves let sky light through from above, so even those facing down are never black */
export const skyGlow = 0.6
