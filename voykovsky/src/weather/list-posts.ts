import type { Area, LampKind } from '../world/area'
import type { Trunk } from './trunk'

/** Radius of each kind of lamp post in its lowest metre, see create-lamp-geometry.ts */
const radii: Record<LampKind, number> = { triple: 0.13, double: 0.13, twin: 0.13, single: 0.19, bell: 0.1, bent: 0.07, slim: 0.06, historic: 0.3, 'historic-wall': 0, 'iron-bells': 0.2, 'iron-pair': 0.15 }

/** Lamp posts, which gather snow like trunks */
export function listPosts({ lamps }: Area): Trunk[] {
  return lamps.filter(([, , , kind]) => radii[kind] > 0).map(([x, z, , kind]) => ({ x, z, foot: radii[kind], radius: radii[kind], narrows: 1, leanX: 0, leanZ: 0 }))
}
