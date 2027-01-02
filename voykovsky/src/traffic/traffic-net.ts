import type { Steps } from '../weather/steps'
import { TrafficRoute } from './traffic-route'
import type { TrafficFile } from './traffic-file'

/** All cells of traffic.json (about 2 m of a lane each) with their neighbours, and the routes over them */
export class TrafficNet {
  routes: TrafficRoute[]
  count: number
  /** Start and end of every cell: x, z, direction, x, z, direction */
  ends: Float32Array
  /** Cosine and sine of the direction at the start and at the end of every cell */
  ways: Float32Array
  length: Float32Array
  /** Metres per second on a dry day */
  speed: Float32Array
  rank: Float32Array
  /** Degrees to the right of the bend that the cell belongs to */
  turn: Float32Array
  /** Cells in the way of others that go across or come towards */
  meets: CellLists
  /** Cells of other lanes in the same direction so close that cars follow one another there */
  beside: CellLists
  crossings: CellLists
  /** Cells on each crossing */
  crossed: CellLists
  rails: Uint8Array
  railCells: Int32Array
  /** The first cell of every piece of the file, and the number of all cells at the end */
  private readonly firsts: number[]

  constructor(file: TrafficFile) {
    this.count = file.pieces.reduce((sum, piece) => sum + piece.nodes.length / 3 - 1, 0)
    this.ends = new Float32Array(this.count * 6)
    this.ways = new Float32Array(this.count * 4)
    this.length = new Float32Array(this.count)
    this.speed = new Float32Array(this.count)
    this.rank = new Float32Array(this.count)
    this.turn = new Float32Array(this.count)
    this.rails = new Uint8Array(this.count)
    this.railCells = Int32Array.from(file.rails)
    for (const cell of file.rails) this.rails[cell] = 1
    this.crossings = listCells(this.count, file.crossings)
    this.crossed = listCells(file.crossings.reduce((most, [, crossing]) => Math.max(most, crossing + 1), 0), file.crossings.map(([cell, crossing]) => [crossing, cell]))
    this.firsts = this.fillCells(file)
    const pairs = file.meets.flatMap(([cell, ...others]) => others.map((other) => [cell, other]))
    this.meets = listCells(this.count, pairs.filter((pair) => !this.goAlong(pair)))
    this.beside = listCells(this.count, [...pairs.filter((pair) => this.goAlong(pair)), ...file.splits.flatMap(([a, b]) => [[a, b], [b, a]])])
    this.routes = file.routes.map((route) => this.layRoute(route))
  }

  /** The same net, whose routes are laid one by one, so that pictures can be drawn in between */
  static *inSteps(file: TrafficFile): Steps<TrafficNet> {
    const net = new TrafficNet({ ...file, routes: [] })
    for (const route of file.routes) {
      yield
      net.routes.push(net.layRoute(route))
    }
    return net
  }

  private layRoute(route: TrafficFile['routes'][number]) {
    return new TrafficRoute({ net: this, route, cells: route.pieces.flatMap((piece) => cellsOf(this.firsts, piece)) })
  }

  private goAlong([cell, other]: number[]) {
    return Math.cos(this.ends[cell * 6 + 2] - this.ends[other * 6 + 2]) > 0.8
  }

  private fillCells({ pieces }: TrafficFile) {
    const firsts = [0]
    let cell = 0
    for (const { nodes, speed, rank, turn } of pieces) {
      for (let at = 0; at + 3 < nodes.length; at += 3) {
        for (let k = 0; k < 6; k++) this.ends[cell * 6 + k] = nodes[at + k]
        this.ways.set([Math.cos(nodes[at + 2]), Math.sin(nodes[at + 2]), Math.cos(nodes[at + 5]), Math.sin(nodes[at + 5])], cell * 4)
        this.length[cell] = Math.hypot(nodes[at + 3] - nodes[at], nodes[at + 4] - nodes[at + 1])
        this.speed[cell] = speed / 3.6
        this.rank[cell] = rank
        this.turn[cell++] = turn
      }
      firsts.push(cell)
    }
    return firsts
  }
}

/** For each key the values from starts[key] to starts[key + 1] */
export interface CellLists { starts: Int32Array; values: Int32Array }

function listCells(count: number, pairs: number[][]): CellLists {
  const starts = new Int32Array(count + 1)
  for (const [key] of pairs) starts[key + 1]++
  for (let key = 0; key < count; key++) starts[key + 1] += starts[key]
  const next = starts.slice()
  const values = new Int32Array(pairs.length)
  for (const [key, value] of pairs) values[next[key]++] = value
  return { starts, values }
}

function cellsOf(firsts: number[], piece: number) {
  return Array.from({ length: firsts[piece + 1] - firsts[piece] }, (_, index) => firsts[piece] + index)
}
