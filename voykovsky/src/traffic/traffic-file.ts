/** Content of public/data/traffic.json, written by scripts/bake-traffic.py */
export interface TrafficFile {
  /** Speed in km/h, turn in degrees to the right, nodes as x, z and direction (radians from east to south) */
  pieces: { speed: number; rank: number; kind: string; turn: number; nodes: number[] }[]
  /** Widths are the widest half of a body up to 4.7 m long and of a longer one that fits through */
  routes: { kind: RouteKind; share: number; widths: number[]; pieces: number[] }[]
  /** A cell and the cells in which another car would touch one there */
  meets: number[][]
  splits: number[][]
  /** A cell and the number of a crossing in walk-network.json */
  crossings: number[][]
  rails: number[]
}

export type RouteKind = 'avenue' | 'street' | 'yard'
