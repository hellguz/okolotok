/** Metres of a square, how far its blades reach, their number per square, how often one bends and its least width in metres */
interface Step { cell: number; reach: number; blades: number; bends: number; width: number }

/** Densities of the lawn, chosen by config.grass.step. The three layers lie over each other: the close one only fills the gaps between the blades of the others, so none has an edge */
export const grassSteps = {
  phone: [{ cell: 0.25, reach: 3, blades: 70, bends: 1, width: 0.007 }, { cell: 0.5, reach: 7, blades: 56, bends: 1, width: 0.008 }, { cell: 0.5, reach: 18, blades: 12, bends: 0, width: 0.01 }],
  light: [{ cell: 0.25, reach: 4.5, blades: 110, bends: 1, width: 0.0062 }, { cell: 0.5, reach: 12, blades: 80, bends: 1, width: 0.007 }, { cell: 0.5, reach: 30, blades: 16, bends: 0, width: 0.009 }],
  medium: [{ cell: 0.25, reach: 6, blades: 160, bends: 2, width: 0.0055 }, { cell: 0.5, reach: 16, blades: 110, bends: 1, width: 0.0062 }, { cell: 0.5, reach: 40, blades: 22, bends: 0, width: 0.008 }],
  dense: [{ cell: 0.25, reach: 8, blades: 220, bends: 2, width: 0.005 }, { cell: 0.5, reach: 21, blades: 150, bends: 1, width: 0.0058 }, { cell: 0.5, reach: 52, blades: 30, bends: 0, width: 0.0075 }],
} satisfies Record<string, Step[]>
