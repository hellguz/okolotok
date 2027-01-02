import type { BufferGeometry } from 'three/webgpu'
import type { GlyphSet } from '../../signs/glyph-set'
import type { TramModel } from '../tram'

/** Number of the line and where it goes, as the signs of a tram show them */
export interface TramSign { number: string; destination: string }
/** Reaches along the straight tram from its middle, the front counted positive. The first body rests on the track at two places; every other one hangs on a joint of a body before it and rests on the track at one place */
export interface TramBody { bone: string; from: number; to: number; rests?: [number, number]; hangs?: { on: number; at: number; rest: number } }
export interface TramBogie { bone: string; at: number; axles: { bone: string; at: number }[] }

/** Low beams and red glow as places along the straight tram; gap is half the distance between the headlamps */
export interface TramLamps { front: { at: number; y: number; gap: number }; tail: { at: number; y: number }; tone: 'warm' | 'cool' }

/** What the movement has to know about a kind of tram. The bone of a body lies at its joint, or halfway between its two rests, at the height of the rails; doors are on the right */
export interface TramType {
  length: number
  width: number
  wheelRadius: number
  bodies: TramBody[]
  bogies: TramBogie[]
  /** Contact with the wire: the body that carries it and its place along the tram */
  bow: { body: number; at: number }
  lamps: TramLamps
  /** Middles and widths of the doors along the tram, for people at stops */
  doors: { at: number; width: number }[]
  /** Floor and steps at the doors from the middle outwards: metres from the middle at which each ends, and its height above the rails */
  treads: { to: number; height: number }[]
  /** Metres from the eye at which the simple shape takes over */
  near: number
  /** The shapes without the texts of a line */
  build: (glyphs: GlyphSet) => TramModel
  /** Texts of a line, on the same bones and with the same material */
  buildSign: (options: { glyphs: GlyphSet; sign: TramSign }) => BufferGeometry
}
