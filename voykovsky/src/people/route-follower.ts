import type { Parties } from './parties'
import { noEdge, type RouteTables } from './route-tables'
import type { WalkNetwork } from './walk-network'

/** Where a party is on its way through the network, and the place ahead that its leader walks to */
export class RouteFollower {
  /** Result of aim(): the place, the way that the route has there, and the edge under it */
  x = 0
  z = 0
  dirX = 0
  dirZ = 0
  edge = 0
  /** The aim is the last place of the route */
  isEnd = false
  /** Number of the crossing that the aim is held at, or -1 */
  heldAt = -1
  /** The first crossing between the leader and the aim, or -1 */
  nextCrossing = -1
  private aimAt = 0
  private isAimForward = true
  private network: WalkNetwork
  private tables: RouteTables
  private parties: Parties

  constructor({ network, tables, parties }: { network: WalkNetwork; tables: RouteTables; parties: Parties }) {
    this.network = network
    this.tables = tables
    this.parties = parties
  }

  /** Puts a party at a node; false where no way leads on from it */
  begin(party: number, node: number) {
    const edge = this.tables.nextEdge(this.parties.table[party], node)
    if (edge === noEdge) return false
    this.enter(party, edge, node, 0)
    return true
  }

  /** Metres from a node to the goal of a party, or -1 without a way */
  measure(party: number, node: number) {
    const { from, to, length } = this.network
    let total = 0
    let at = node
    const goal = this.goalNode(party)
    while (at !== goal) {
      const edge = this.tables.nextEdge(this.parties.table[party], at)
      if (edge === noEdge) return -1
      total += length[edge]
      at = from[edge] === at ? to[edge] : from[edge]
    }
    return total
  }

  /** Goes on along the way without walking it, for parties that are put in the middle of it */
  skip(party: number, metres: number) {
    const { at, edge } = this.parties
    at[party] += metres
    while (at[party] > this.network.length[edge[party]]) {
      const node = this.lastNode(party)
      const next = this.tables.nextEdge(this.parties.table[party], node)
      if (next === noEdge) {
        at[party] = this.network.length[edge[party]]
        return
      }
      this.enter(party, next, node, at[party] - this.network.length[edge[party]])
    }
  }

  /** Moves the place on the route to where the leader has got */
  follow(party: number, x: number, z: number) {
    const { at, edge } = this.parties
    const length = this.network.length[edge[party]]
    at[party] = this.project(party, x, z)
    // where the way turns back on itself the aim can fall on the leader's own feet, so whoever stands goes on to the next edge sooner
      if (at[party] < length - (this.parties.stuck[party] > 3 ? 1.5 : 0.5)) return
    const node = this.lastNode(party)
    const next = this.tables.nextEdge(this.parties.table[party], node)
    if (next === noEdge) return
    const crossing = this.network.crossing[next]
    if (crossing >= 0 && crossing !== this.parties.mayCross[party]) return
    this.enter(party, next, node, 0)
  }

  /** Finds the place some metres ahead on the route; it stops at the goal and at a crossing without leave */
  aim(party: number, ahead: number) {
    let edge = this.parties.edge[party]
    let isForward = this.parties.isForward[party] === 1
    let at = this.parties.at[party] + ahead
    const table = this.parties.table[party]
    this.isEnd = false
    this.heldAt = -1
    this.nextCrossing = -1
    while (at > this.network.length[edge]) {
      const node = isForward ? this.network.to[edge] : this.network.from[edge]
      const next = this.tables.nextEdge(table, node)
      if (next === noEdge) {
        this.isEnd = true
        at = this.network.length[edge]
        break
      }
      const crossing = this.network.crossing[next]
      if (crossing >= 0) {
        this.nextCrossing = crossing
        if (crossing !== this.parties.mayCross[party]) {
          this.heldAt = crossing
          at = this.network.length[edge]
          break
        }
      }
      at -= this.network.length[edge]
      edge = next
      isForward = this.network.from[edge] === node
    }
    this.aimAt = at
    this.isAimForward = isForward
    this.place(edge, isForward, at)
  }

  /** Puts a party at the last aim: who cuts a corner can stand on it while the way behind still counts as ahead */
  takeAim(party: number) {
    this.parties.edge[party] = this.edge
    this.parties.isForward[party] = this.isAimForward ? 1 : 0
    this.parties.at[party] = this.aimAt
  }

  goalNode(party: number) {
    return this.network.ends[this.parties.goal[party]].node
  }

  private enter(party: number, edge: number, node: number, at: number) {
    this.parties.edge[party] = edge
    this.parties.isForward[party] = this.network.from[edge] === node ? 1 : 0
    this.parties.at[party] = at
  }

  private lastNode(party: number) {
    const edge = this.parties.edge[party]
    return this.parties.isForward[party] === 1 ? this.network.to[edge] : this.network.from[edge]
  }

  private place(edge: number, isForward: boolean, at: number) {
    const { x, z, along, length } = this.network
    const from = Math.min(Math.max(isForward ? at : length[edge] - at, 0), length[edge])
    const i = this.network.findSegment(edge, from)
    const size = Math.max(along[i + 1] - along[i], 1e-6)
    const share = (from - along[i]) / size
    const sign = isForward ? 1 : -1
    this.x = x[i] + (x[i + 1] - x[i]) * share
    this.z = z[i] + (z[i + 1] - z[i]) * share
    this.dirX = ((x[i + 1] - x[i]) / size) * sign
    this.dirZ = ((z[i + 1] - z[i]) / size) * sign
    this.edge = edge
  }

  /** The place on the edge that is nearest, not far from the last one, so that it cannot jump over a bend */
  private project(party: number, px: number, pz: number) {
    const { x, z, along, length, firstPoint } = this.network
    const edge = this.parties.edge[party]
    const isForward = this.parties.isForward[party] === 1
    const last = isForward ? this.parties.at[party] : length[edge] - this.parties.at[party]
    const low = Math.max(last - (isForward ? 0.6 : 3), 0)
    const high = Math.min(last + (isForward ? 3 : 0.6), length[edge])
    let best = last
    let nearest = Infinity
    for (let i = this.network.findSegment(edge, low); i < firstPoint[edge + 1] - 1 && along[i] <= high; i++) {
      const size = Math.max(along[i + 1] - along[i], 1e-6)
      const dx = (x[i + 1] - x[i]) / size
      const dz = (z[i + 1] - z[i]) / size
      const at = Math.min(Math.max(along[i] + (px - x[i]) * dx + (pz - z[i]) * dz, along[i], low), along[i + 1], high)
      const off = Math.hypot(px - x[i] - dx * (at - along[i]), pz - z[i] - dz * (at - along[i]))
      if (off >= nearest) continue
      nearest = off
      best = at
    }
    return isForward ? best : length[edge] - best
  }
}
