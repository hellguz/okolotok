/** Left, top, right and bottom of the part of a leaf picture that holds leaves, 0-1 */
export type LeafBox = [number, number, number, number]

/** For each species the part of its two leaf pictures (materials/create-leaf-texture.ts) outside which there is no leaf in any season. Cards that only show this part look the same and have fewer empty pixels. Measured, not chosen: after a change to how leaves are drawn, run scripts/check-leaf-boxes.mjs, as phones cut off a leaf outside its box */
export const leafBoxes: Record<string, { spray: LeafBox; clump: LeafBox }> = {
  linden: { spray: [0.082, 0, 0.985, 0.996], clump: [0.06, 0, 0.972, 0.945] },
  maple: { spray: [0.004, 0, 0.994, 1], clump: [0.069, 0.029, 0.969, 0.98] },
  birch: { spray: [0.149, 0, 0.936, 0.998], clump: [0.138, 0.013, 0.902, 0.983] },
  ash: { spray: [0.035, 0, 0.991, 1], clump: [0.016, 0, 0.999, 0.995] },
  poplar: { spray: [0.061, 0, 0.968, 0.995], clump: [0.053, 0.041, 0.973, 0.958] },
  'topped-poplar': { spray: [0.064, 0, 0.967, 0.985], clump: [0.031, 0.009, 0.977, 0.975] },
  'red-maple': { spray: [0.078, 0, 0.959, 1], clump: [0.04, 0.042, 0.99, 0.974] },
  spruce: { spray: [0.215, 0, 0.857, 0.965], clump: [0.156, 0, 0.837, 0.945] },
  boxelder: { spray: [0.004, 0, 1, 1], clump: [0.018, 0, 0.987, 1] },
  chestnut: { spray: [0.004, 0, 0.998, 1], clump: [0.029, 0.037, 0.972, 0.985] },
  'bird-cherry': { spray: [0.01, 0, 0.935, 0.99], clump: [0.043, 0.005, 0.982, 1] },
  pine: { spray: [0.123, 0, 0.961, 1], clump: [0.125, 0, 0.885, 0.971] },
  'old-spruce': { spray: [0.164, 0, 0.842, 0.969], clump: [0.183, 0, 0.837, 0.94] },
  shrub: { spray: [0.021, 0, 0.872, 0.96], clump: [0.006, 0.027, 0.98, 0.99] },
  larch: { spray: [0.097, 0, 0.867, 0.991], clump: [0.229, 0, 0.842, 0.951] },
  // the leaves are drawn as those of the bird-cherry, with the same numbers
  apple: { spray: [0.01, 0, 0.935, 0.99], clump: [0.043, 0.005, 0.982, 1] },
  // a first guess with room to spare
  thuja: { spray: [0, 0, 1, 1], clump: [0, 0, 1, 1] },
  // the needles are drawn as those of the pine, with more shoots, so there is room to spare
  'forest-pine': { spray: [0, 0, 1, 1], clump: [0, 0, 1, 1] },
  'street-cherry': { spray: [0.01, 0, 0.935, 0.99], clump: [0.035, 0.013, 0.998, 0.974] },
  'lombardy-poplar': { spray: [0.061, 0, 0.968, 0.995], clump: [0, 0, 1, 0.977] },
}
