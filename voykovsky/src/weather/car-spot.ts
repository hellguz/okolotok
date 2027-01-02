import type { Box3, Matrix4 } from 'three/webgpu'

/** Where a car stands or stood: its middle, its size in its own metres, the way to its front (its right side is the way turned clockwise) and its random value */
export interface CarSpot { x: number; z: number; box: Box3; matrix: Matrix4; ahead: { x: number; z: number }; chance: number; isGone: boolean }
