import { config } from './config'

/** Values that replace those of the config */
type Values = { [Name in keyof typeof config]?: Partial<(typeof config)[Name]> }

/** full is what the config says. finest goes beyond it, medium is what laptops start with and light what phones start with */
export interface DetailPart { finest?: Values; medium?: Values; light: Values }

/** What costs the graphics chip or its memory, as the settings panel offers it; its words are in ui/panel/texts.ts */
export const detailParts = {
  sunShadows: { medium: { shadow: { mapSizes: [2048, 1024, 2048], samples: 4 } }, light: { shadow: { mapSizes: [1024, 1024, 2048], samples: 2 } } },
  corners: { light: { picture: { hasOcclusion: false } } },
  glow: { light: { picture: { hasGlow: false } } },
  textures: { light: { picture: { groundPixels: 512, texturePixels: 512 } } },
  trees: { medium: { trees: { near: 14, middle: 34, far: 90, distant: 170, mostVariants: 100 }, farTrees: { isOn: true, from: 85 } }, light: { trees: { near: 7, middle: 20, far: 50, distant: 120, mostVariants: 1 } } },
  lawn: { medium: { grass: { step: 'light' } }, light: { grass: { step: 'phone' } } },
  litter: { medium: { litter: { count: 5000, radius: 5.5, flying: 700, reach: 14, fluff: 300 } }, light: { litter: { count: 2400, radius: 4, flying: 300, reach: 10, fluff: 200 } } },
  houses: { medium: { buildings: { fineDistance: 70, remoteDistance: 140 } }, light: { buildings: { fineDistance: 45, remoteDistance: 110 } } },
  sky: { medium: { clouds: { picture: 2048, steps: 48 } }, light: { clouds: { picture: 1024, steps: 32 }, change: { turned: 18, risen: 2.5 } } },
  skyline: { light: { skyline: { blocks: 400, trees: 0 } } },
  points: { finest: { picture: { pixelRatio: 3 } }, medium: { picture: { pixelRatio: 1.25 } }, light: { picture: { pixelRatio: 1 } } },
  views: { light: { viewModes: { samples: 0 } } },
  // the picture is the same without it, and a phone that runs out of memory closes the page
  ahead: { light: { start: { warmsShapes: false } } },
} satisfies Record<string, DetailPart>
