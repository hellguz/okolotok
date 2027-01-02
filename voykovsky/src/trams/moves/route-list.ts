import parts from 'place-parts'
import type { Point2 } from '../../world/area'

/** One of the keys of paths */
export type PathName = string
/** One of the keys of outerTracks: a side on which trams come and go */
export type SideName = string
/** Place of the front of a standing tram: the point of the map and metres past it */
export interface RouteStop { name: string; at: Point2; past: number }
/** The ways of the map that a tram takes: where it appears, the stops in their order, where it leaves */
export interface RoutePath { from: SideName; stops: RouteStop[]; to: SideName }
/** A line in one direction: its number, the sign, its way and the minutes by which it is shifted against the others */
export interface TramLine { number: string; destination: string; path: PathName; shift: number }

/** All that is known of the trams of a place */
export interface TramRoutes {
  /** Members of the route relations of OpenStreetMap, as points that a tram passes */
  paths: Record<PathName, RoutePath>
  lines: TramLine[]
  /** Stop at which lines that leave on the side they came from wait longer, as they end there */
  lastStop: string
  /** Tracks beyond the edge of the model, where trams come from and go to, in the direction of travel; the first or last point lies on the edge */
  outerTracks: Record<SideName, { into: Point2[]; away: Point2[] }>
  /** Where trams are slower than their curves allow, in metres per second: speeds of the map, switches, and crossings on foot or by car */
  slowPlaces: { at: Point2; radius: number; speed: number }[]
  /** Where trams that turn off show it */
  junctions: { at: Point2; radius: number }[]
}

const none: TramRoutes = { paths: {}, lines: [], lastStop: '', outerTracks: {}, slowPlaces: [], junctions: [] }

export const { paths: routePaths, lines: tramLines, lastStop, outerTracks, slowPlaces, junctions } = parts.trams ?? none
