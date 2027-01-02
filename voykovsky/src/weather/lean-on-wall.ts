import type { Vector3 } from 'three/webgpu'
import type { Ledge } from './find-ledges'
import type { OpenLedge } from './ledge-snow'
import type { Wall } from './list-walls'

/** Metres in front of a wall: how far a ledge may stand off it, how far it may reach out and how deep it may go in, and how exactly its sides have to follow the wall */
const reach = { off: 0.3, out: 2.5, inside: 0.8, askew: 0.05 }
/** Metres below the top of a wall from which on a ledge belongs to the roof */
const roof = 0.6
/** Metres beside the end of a wall */
const beside = 0.1

/** Cuts off what a sill, a plinth or a balcony has inside its wall: snow that is heaped over all of its width leaves only a slanted slice in front. The first two corners are then the ones farthest from the wall */
export function leanOnWall({ ledge, walls }: { ledge: Ledge; walls: Wall[] }): OpenLedge {
  for (const wall of walls) {
    const lean = findLean({ ledge, wall })
    if (lean) return lean
  }
  return { ledge, wall: undefined, isFlush: false }
}

function findLean({ ledge, wall: { from: [a, b], to: [c, d], building } }: { ledge: Ledge; wall: Wall }): OpenLedge | undefined {
  if (ledge[0].y > building.groundTop + building.height - roof) return undefined
  const length = Math.hypot(c - a, d - b) || 1
  const [u, w] = [(c - a) / length, (d - b) / length]
  // the house lies to the right
  const away = ledge.map(({ x, z }) => (x - a) * w - (z - b) * u)
  const [least, less, more, most] = [...away].sort((one, other) => one - other)
  if (most < reach.askew || most > reach.out || least < -reach.inside || least > reach.off) return undefined
  if (less - least > reach.askew || most - more > reach.askew) return undefined
  const along = ledge.reduce((sum, { x, z }) => sum + ((x - a) * u + (z - b) * w) / 4, 0)
  if (along < -beside || along > length + beside) return undefined
  const first = away.findIndex((metres, k) => metres >= more && away[(k + 1) % 4] >= more)
  if (first < 0) return undefined
  const cut = ledge.map((corner, k) => pushOut({ corner, metres: Math.max(-away[k], 0), x: w, z: -u }))
  const angle = Math.atan2(-u, w)
  return { ledge: [cut[first], cut[(first + 1) % 4], cut[(first + 2) % 4], cut[(first + 3) % 4]], wall: angle > 0 ? angle : angle + Math.PI * 2, isFlush: least < reach.askew }
}

function pushOut({ corner, metres, x, z }: { corner: Vector3; metres: number; x: number; z: number }) {
  const moved = corner.clone()
  moved.x += x * metres
  moved.z += z * metres
  return moved
}
