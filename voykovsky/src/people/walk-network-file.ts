/** What scripts/bake-walks.py writes to public/data/walk-network.json; metres, x east and z south */
export interface WalkNetworkFile {
  /** Names of the kinds of ways, see WayKind */
  kinds: string[]
  /** x, z and the number of the part of the network; nobody can walk from one part to another */
  nodes: number[][]
  edges: { a: number; b: number; kind: number; level: number; crossing: number; points: number[][] }[]
  ends: WalkEnd[]
  crossings: Crossing[]
}

/** Where trips begin and end. home is the main door of a staircase, door any other one, edge the border of the area */
export type EndKind = 'home' | 'door' | 'shop' | 'metro' | 'tram' | 'bus' | 'bench' | 'playground' | 'edge'

export interface WalkEnd {
  kind: EndKind
  node: number
  /** Just inside of the door, on the bench, or the place itself */
  inside: number[]
  building: number
  name?: string
  /** Of a stop: its place on the track or at the kerb */
  at?: number[]
  /** Of a stop: where people stand and wait, neighbours one after the other */
  waits?: number[][]
  /** Kind of the shop, as in area.json */
  trade?: string
}

/** Where people may cross a street or tracks, from kerb to kerb; its number is its place in the list */
export interface Crossing {
  /** road also where tracks lie beside it; rail is the railway, which has no trams */
  kind: 'road' | 'tram' | 'rail'
  hasSignals: boolean
  a: number[]
  b: number[]
}

/** In the order of kinds in the file; link is a trodden way over grass or a yard to a door */
export const wayKinds = { footway: 0, path: 1, drive: 2, steps: 3, passage: 4, crossing: 5, link: 6 }
