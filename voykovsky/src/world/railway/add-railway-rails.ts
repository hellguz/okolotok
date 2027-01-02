import { Color, type Vector3 } from 'three/webgpu'
import type { Area } from '../area'
import type { StreetParts } from '../street/street-parts'
import { layPath } from './lay-path'
import type { Railway, RailwayTrack } from './railway'
import { slicePath } from './slice-path'
import { sweepProfile } from './sweep-profile'

const steel = new Color('#b4b8bb')
/** Rail sides rust; dark colours are rough in this material */
const rust = new Color('#4b3224')
const darkRust = new Color('#35251c')
/** Half of 1520 mm and half the width of the head */
const middle = 0.797
/** Heavy rail as metres from its middle and down from its top */
const whole: [number, number][] = [[-0.075, -0.18], [-0.075, -0.168], [-0.009, -0.148], [-0.009, -0.045], [-0.037, -0.034], [-0.037, -0.009], [-0.027, 0], [0.027, 0], [0.037, -0.009], [0.037, -0.034], [0.009, -0.045], [0.009, -0.148], [0.075, -0.168], [0.075, -0.18]]
const wholeColours = [darkRust, rust, rust, darkRust, rust, steel, steel, steel, rust, darkRust, rust, rust, darkRust]
const simple: [number, number][] = [[-0.037, -0.18], [-0.035, 0], [0.035, 0], [0.037, -0.18]]

/** Two rails of 1520 mm gauge */
export function addRailwayRails({ area, railway, parts, track }: { area: Area; railway: Railway; parts: StreetParts; track: RailwayTrack }) {
  // where a branch leaves, both tracks share a place, so the main one lies a hair higher
  const path = layPath({ area, points: track.points, lift: railway.railTop - (track.isMain ? 0 : 0.004) })
  const [from, to] = track.detail
  const pieces = to > from ? [{ points: slicePath({ path, from: 0, to: from }), isNear: false }, { points: slicePath({ path, from, to }), isNear: true }, { points: slicePath({ path, from: to, to: Infinity }), isNear: false }] : [{ points: path, isNear: false }]
  for (const { points, isNear } of pieces) if (points.length > 1) for (const side of [-1, 1]) addRail({ parts, points, side, isNear })
}

function addRail({ parts, points, side, isNear }: { parts: StreetParts; points: Vector3[]; side: number; isNear: boolean }) {
  const builder = parts.at({ material: 'rail', x: points[0].x, z: points[0].z })
  if (!isNear) return sweepProfile({ builder, path: points, outline: shifted(simple, side), colours: [rust, steel, rust] })
  sweepProfile({ builder, path: points, outline: shifted(whole.slice(5, 9), side), colours: wholeColours.slice(5, 8) })
  builder.isFine = true
  sweepProfile({ builder, path: points, outline: shifted(whole.slice(0, 6), side), colours: wholeColours.slice(0, 5) })
  sweepProfile({ builder, path: points, outline: shifted(whole.slice(8), side), colours: wholeColours.slice(8) })
  builder.isFine = false
}

/** Outline at the place of the left or right rail */
function shifted(outline: [number, number][], side: number) {
  return outline.map(([u, y]): [number, number] => [u + side * middle, y])
}
