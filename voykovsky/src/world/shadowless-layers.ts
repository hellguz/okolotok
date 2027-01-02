import type { Layer } from './facade-job'

/** Layers of the houses that throw no shadow worth a draw */
export const shadowless = new Set<string>(['sign', 'frame', 'entranceLamp', 'lightPool'] satisfies Layer[])
