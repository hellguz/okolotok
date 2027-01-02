import type { PassTime } from './pass-timer'

/** One drawn frame, all in milliseconds: gap since the frame before, update is the page's own work before drawing, draw the work of three.js, wait the time after that until the graphics chip had finished, chip the time on the chip itself where it can be timed; draws and triangles as three.js counts them, without indirect draws */
export interface SpeedFrame { gap: number; update: number; draw: number; wait: number | undefined; chip: number | undefined; passes: PassTime[]; draws: number; triangles: number }

/** The frames of one step, or of the untouched picture, whose step is called control; leaves are the million triangles of leaves in both of their passes, for steps that change how many there are */
export interface SpeedSample { step: string; frames: SpeedFrame[]; leaves?: number }

/** One place with all its samples in the order in which they were drawn; trees are the triangles of its trees in millions */
export interface SpeedView { name: string; x: number; z: number; trees: { all: number; leaves: number }; samples: SpeedSample[] }

export const controlName = 'control'
