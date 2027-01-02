import type { Node } from 'three/webgpu'
import { mix, smoothstep } from 'three/tsl'
import type { Environment } from '../environment/environment'

/** Most that streets are cleared, which are not salted from edge to edge like the avenue: a strip of packed snow stays between the wheels */
const street = 0.62

/** How far ploughs, salt and traffic have worn a road bare since the last snowfall: first the avenue and the roads along it, later other streets, 0 always in yards. Busy is 0 in yards, about 1 on streets, 1.3 on the roads along the avenue and 2 on it */
export function findRoadClear({ busy, environment }: { busy: Node<'float'>; environment: Environment }) {
  const { roadClear } = environment.uniforms
  return mix(roadClear.y.mul(street), roadClear.x, smoothstep(1.05, 1.28, busy)).mul(smoothstep(0.35, 0.8, busy)).toVar()
}
