import type { BufferGeometry } from 'three/webgpu'

/** One draw of the lawn: squares of cell metres around the walker, each filled with the same patch of blades in eight turns. The last blades end at reach; width is the least width of a blade; all in metres. heads is the share of the blades that can be the head of a dandelion in spring */
export interface GrassLevel { cell: number; reach: number; width: number; geometry: BufferGeometry; isHerbs: boolean; heads?: number }
