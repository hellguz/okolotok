import type { Material, Node, Texture } from 'three/webgpu'

/** A scan on a surface and where it is read; share says how much of the surface shows it, all of it if missing */
export interface SurfaceScan { map: Texture; st: Node<'vec2'>; share?: Node<'float'> }

/** What the view modes need to know about materials whose scans cannot be found from outside. The lists are only made once such a mode is chosen */
export const surfaceScans = new WeakMap<Material, () => SurfaceScan[]>()
