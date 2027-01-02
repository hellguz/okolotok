import type { WalkNetwork } from './walk-network'
import { wayKinds } from './walk-network-file'

/** The nearest way to every goal, from every node. A table is made the first time somebody goes to its goal, a piece per picture */
export class RouteTables {
  private network: WalkNetwork
  /** Place of a goal in the tables by its node, -1 for other nodes */
  private places: Int16Array
  private goals: Uint16Array
  /** For every table and node the edge to take next, or noEdge */
  private next: Uint16Array
  /** Round of prices each table was made with, 0 for none */
  private rounds: Uint32Array
  private round = 1
  /** Metres that a metre of each kind of way counts as, for everyone and for those who avoid stairs */
  private prices: Float32Array
  private waiting: Uint16Array
  private waitingCount = 0
  private working = -1
  private costs: Float64Array
  private work: Uint16Array
  private heapNodes: Uint16Array
  private heapCosts: Float64Array
  private heapSize = 0

  constructor({ network, goals }: { network: WalkNetwork; goals: number[] }) {
    this.network = network
    this.goals = Uint16Array.from(new Set(goals))
    this.places = new Int16Array(network.nodeCount).fill(-1)
    this.goals.forEach((node, place) => (this.places[node] = place))
    const tables = this.goals.length * 2
    this.next = new Uint16Array(tables * network.nodeCount).fill(noEdge)
    this.rounds = new Uint32Array(tables)
    this.waiting = new Uint16Array(tables)
    this.prices = new Float32Array(wayKindCount * 2).fill(1)
    this.costs = new Float64Array(network.nodeCount)
    this.work = new Uint16Array(network.nodeCount)
    this.heapNodes = new Uint16Array(network.edgeCount * 2 + 2)
    this.heapCosts = new Float64Array(network.edgeCount * 2 + 2)
  }

  /** New tables follow these prices, one per kind of way; those in use are made again when the next person asks for them */
  setPrices(prices: Float32Array) {
    this.prices.set(prices)
    this.prices.set(prices, wayKindCount)
    this.prices[wayKindCount + wayKinds.steps] = priceOfStairs
    this.round++
  }

  /** Number of the table for a goal once it is ready, before that -1; asking again and again is fine */
  find(goal: number, avoidsStairs: boolean) {
    const place = this.places[goal]
    if (place < 0) throw new Error(`Node ${goal} is not a goal`)
    const table = place * 2 + (avoidsStairs ? 1 : 0)
    if (this.rounds[table] !== this.round) this.request(table)
    return this.rounds[table] === 0 ? -1 : table
  }

  /** Edge to take from a node, noEdge at the goal and where no way leads there */
  nextEdge(table: number, node: number) {
    return this.next[table * this.network.nodeCount + node]
  }

  /** Go on with the waiting tables for at most this number of nodes */
  update(nodes: number) {
    let left = nodes
    while (left > 0) {
      if (this.working < 0 && !this.begin()) return
      left -= this.settle(left)
    }
  }

  private request(table: number) {
    if (table === this.working) return
    for (let i = 0; i < this.waitingCount; i++) if (this.waiting[i] === table) return
    this.waiting[this.waitingCount++] = table
  }

  private begin() {
    if (this.waitingCount === 0) return false
    this.working = this.waiting[0]
    this.waiting.copyWithin(0, 1, this.waitingCount)
    this.waitingCount--
    this.costs.fill(Infinity)
    this.work.fill(noEdge)
    this.heapSize = 0
    const goal = this.goals[this.working >> 1]
    this.costs[goal] = 0
    this.push(goal, 0)
    return true
  }

  /** Settles nodes from the goal outwards; returns how many */
  private settle(most: number) {
    let count = 0
    while (this.heapSize > 0 && count < most) {
      const cost = this.heapCosts[0]
      const node = this.pop()
      if (cost > this.costs[node]) continue
      count++
      this.spread(node, cost)
    }
    if (this.heapSize === 0) this.finish()
    return Math.max(count, 1)
  }

  private spread(node: number, cost: number) {
    const { firstOut, out, from, to, kind, length } = this.network
    const profile = (this.working & 1) * wayKindCount
    for (let i = firstOut[node]; i < firstOut[node + 1]; i++) {
      const edge = out[i]
      const other = from[edge] === node ? to[edge] : from[edge]
      const total = cost + length[edge] * this.prices[profile + kind[edge]]
      if (total >= this.costs[other]) continue
      this.costs[other] = total
      this.work[other] = edge
      this.push(other, total)
    }
  }

  private finish() {
    this.next.set(this.work, this.working * this.network.nodeCount)
    this.rounds[this.working] = this.round
    this.working = -1
  }

  private push(node: number, cost: number) {
    let i = this.heapSize++
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (this.heapCosts[parent] <= cost) break
      this.heapCosts[i] = this.heapCosts[parent]
      this.heapNodes[i] = this.heapNodes[parent]
      i = parent
    }
    this.heapCosts[i] = cost
    this.heapNodes[i] = node
  }

  private pop() {
    const top = this.heapNodes[0]
    const size = --this.heapSize
    const cost = this.heapCosts[size]
    const node = this.heapNodes[size]
    let i = 0
    while (i * 2 + 1 < size) {
      let child = i * 2 + 1
      if (child + 1 < size && this.heapCosts[child + 1] < this.heapCosts[child]) child++
      if (this.heapCosts[child] >= cost) break
      this.heapCosts[i] = this.heapCosts[child]
      this.heapNodes[i] = this.heapNodes[child]
      i = child
    }
    this.heapCosts[i] = cost
    this.heapNodes[i] = node
    return top
  }
}

/** Stands for no way on */
export const noEdge = 65535
const wayKindCount = 7
/** Metres that a metre of stairs counts as for prams and elderly people */
const priceOfStairs = 40
