import type { Crossing, WalkEnd, WalkNetworkFile } from './walk-network-file'

/** The ways of people as lists of numbers, so that walking along them makes no garbage */
export class WalkNetwork {
  readonly ends: WalkEnd[]
  readonly crossings: Crossing[]
  readonly nodeX: Float32Array
  readonly nodeZ: Float32Array
  readonly nodePart: Uint16Array
  /** Edges at node n are out[firstOut[n]] up to firstOut[n + 1] */
  readonly firstOut: Uint32Array
  readonly out: Uint16Array
  readonly from: Uint16Array
  readonly to: Uint16Array
  readonly kind: Uint8Array
  readonly level: Uint8Array
  /** Number of the crossing or -1 */
  readonly crossing: Int16Array
  readonly length: Float32Array
  /** Points of edge e are firstPoint[e] up to firstPoint[e + 1]; along is their way from the start of the edge */
  readonly firstPoint: Uint32Array
  readonly x: Float32Array
  readonly z: Float32Array
  readonly along: Float32Array

  constructor({ nodes, edges, ends, crossings }: WalkNetworkFile) {
    this.ends = ends
    this.crossings = crossings
    this.nodeX = Float32Array.from(nodes, ([x]) => x)
    this.nodeZ = Float32Array.from(nodes, ([, z]) => z)
    this.nodePart = Uint16Array.from(nodes, ([, , part]) => part)
    this.from = Uint16Array.from(edges, ({ a }) => a)
    this.to = Uint16Array.from(edges, ({ b }) => b)
    this.kind = Uint8Array.from(edges, ({ kind }) => kind)
    this.level = Uint8Array.from(edges, ({ level }) => level)
    this.crossing = Int16Array.from(edges, ({ crossing }) => crossing)
    this.firstOut = new Uint32Array(nodes.length + 1)
    this.out = new Uint16Array(edges.length * 2)
    this.firstPoint = new Uint32Array(edges.length + 1)
    const points = edges.flatMap((edge) => edge.points)
    this.x = Float32Array.from(points, ([x]) => x)
    this.z = Float32Array.from(points, ([, z]) => z)
    this.along = new Float32Array(points.length)
    this.length = new Float32Array(edges.length)
    this.measure(edges.map((edge) => edge.points.length))
    this.joinEdges(nodes.length)
  }

  get nodeCount() {
    return this.nodeX.length
  }

  get edgeCount() {
    return this.from.length
  }

  /** The point of an edge from which the way leads over a place at some metres from its start */
  findSegment(edge: number, at: number) {
    let i = this.firstPoint[edge]
    const last = this.firstPoint[edge + 1] - 2
    while (i < last && this.along[i + 1] < at) i++
    return i
  }

  private measure(counts: number[]) {
    counts.forEach((count, edge) => {
      const first = this.firstPoint[edge]
      this.firstPoint[edge + 1] = first + count
      for (let i = first + 1; i < first + count; i++) this.along[i] = this.along[i - 1] + Math.hypot(this.x[i] - this.x[i - 1], this.z[i] - this.z[i - 1])
      this.length[edge] = this.along[first + count - 1]
    })
  }

  private joinEdges(nodeCount: number) {
    for (let edge = 0; edge < this.edgeCount; edge++) {
      this.firstOut[this.from[edge] + 1]++
      this.firstOut[this.to[edge] + 1]++
    }
    for (let node = 0; node < nodeCount; node++) this.firstOut[node + 1] += this.firstOut[node]
    const next = this.firstOut.slice()
    for (let edge = 0; edge < this.edgeCount; edge++) {
      this.out[next[this.from[edge]]++] = edge
      this.out[next[this.to[edge]]++] = edge
    }
  }
}
