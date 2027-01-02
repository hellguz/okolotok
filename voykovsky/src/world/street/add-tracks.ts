import { Color, Vector3 } from 'three/webgpu'
import type { Area, Mast, Point2 } from '../area'
import { floorHeight } from '../floor-height'
import { groundHeight } from '../ground-height'
import { smoothTracks } from '../smooth-tracks'

import { addSleepers } from './add-sleepers'
import type { StreetParts } from './street-parts'

type Track = Area['tracks'][number]

const steel = new Color('#aeb4b8')
const flank = new Color('#2f2822')
const groove = new Color('#1b1917')
const grey = new Color('#6f7476')
const dark = new Color('#23282a')
const concrete = new Color('#a5a29a')
const up = new Vector3(0, 1, 0)
const contactWireHeight = 5.8
const longestBracket = 4.5
const railOffset = 0.77
/** Section of a grooved rail for the 1524 mm gauge, as metres from the middle of the track and above the ground: guard lip, groove, head; nearly flush with the road (photo 166541125371048) */
const railProfile: { from: [number, number]; to: [number, number]; colour: Color }[] = [
  { from: [0.704, 0.009], to: [0.722, 0.01], colour: flank },
  { from: [0.722, 0.008], to: [0.762, 0.008], colour: groove },
  { from: [0.762, 0.011], to: [0.82, 0.011], colour: steel },
  { from: [0.82, 0.011], to: [0.84, 0.004], colour: flank },
]

/** Tram rails with their contact wires and concrete masts; the trolleybus wires of older photos are gone */
export function addTracks({ area, parts }: { area: Area; parts: StreetParts }) {
  const tracks = smoothTracks(area.tracks)
  const wires = tracks.filter(({ kind }) => kind === 'tram')
  for (const track of tracks) {
    const feet = track.points.map((at) => footOf({ area, track, at }))
    addRails({ area, track, parts, feet })
    addSleepers({ area, parts, feet })
  }
  for (const track of wires) {
    // every second point is close enough for a thin wire
    const wire = track.points.filter((_, i) => i % 2 === 0 || i === track.points.length - 1).map((at) => footOf({ area, track, at }))
    parts.at({ material: 'cable', x: wire[0].x, z: wire[0].z }).line({ path: wire.map((at) => at.setY(at.y + contactWireHeight)), radius: 0.009, colour: dark })
  }
  for (const mast of area.street.masts) addMast({ area, parts, mast, wires })
}

/** Both grooved rails along the feet of a track */
function addRails({ area, track, parts, feet }: { area: Area; track: Track; parts: StreetParts; feet: Vector3[] }) {
  const sides = feet.map((_, i) => new Vector3().subVectors(feet[Math.min(i + 1, feet.length - 1)], feet[Math.max(i - 1, 0)]).setY(0).normalize().cross(up))
  // each rail follows the ground below itself, because the bed also slopes sideways
  const heights = [-1, 1].map((hand) => feet.map((foot, i) => footOf({ area, track, at: [foot.x + sides[i].x * hand * railOffset, foot.z + sides[i].z * hand * railOffset] }).y))
  for (let i = 1; i < feet.length; i++) {
    const builder = parts.at({ material: 'rail', x: feet[i - 1].x, z: feet[i - 1].z })
    for (const [index, hand] of [-1, 1].entries()) {
      for (const { from, to, colour } of railProfile) {
        const [left, right] = hand > 0 ? [to, from] : [[-from[0], from[1]], [-to[0], to[1]]]
        const [a, b, c, d] = [[i - 1, left[0], left[1]], [i, left[0], left[1]], [i, right[0], right[1]], [i - 1, right[0], right[1]]].map(([k, offset, y]) => feet[k].clone().addScaledVector(sides[k], offset).setY(heights[index][k] + y))
        builder.quad(a, b, c, d, [0, 0, 1, 1], colour)
      }
    }
  }
}

/** On the ground a track lies on the bed right above it, never on a bridge over it */
function footOf({ area, track, at: [x, z] }: { area: Area; track: Track; at: Point2 }) {
  return new Vector3(x, floorHeight({ area, x, z, feet: track.onDeck ? Infinity : groundHeight({ area, x, z }) }), z)
}

/** Pole beside the track; a near one holds the contact wire on a bracket, a far one on a span wire */
function addMast({ area, parts, mast: [x, z, mapX, mapZ], wires }: { area: Area; parts: StreetParts; mast: Mast; wires: Track[] }) {
  const [wireX, wireZ] = findNearest({ points: wires.flatMap(({ points }) => points), to: [mapX, mapZ] })
  const builder = parts.at({ material: 'metal', x, z })
  const cables = parts.at({ material: 'cable', x, z })
  const foot = new Vector3(x, floorHeight({ area, x, z }), z)
  const wire = new Vector3(wireX, floorHeight({ area, x: wireX, z: wireZ }) + contactWireHeight, wireZ)
  const holder = wire.clone().setY(wire.y + 0.55)
  const isNear = Math.hypot(x - wireX, z - wireZ) < longestBracket
  builder.tube({ path: [foot, foot.clone().setY(foot.y + 7.6)], radii: [0.15, 0.09], colour: concrete })
  const bracket = [foot.clone().setY(holder.y), holder]
  if (isNear) builder.tube({ path: bracket, radii: [0.03, 0.025], sides: 6, colour: grey })
  else cables.line({ path: bracket, radius: 0.01, colour: grey })
  if (isNear) cables.line({ path: [foot.clone().setY(holder.y + 0.8), holder], radius: 0.012, colour: dark })
  cables.line({ path: [holder, wire], radius: 0.015, colour: dark })
}

function findNearest({ points, to }: { points: Point2[]; to: Point2 }) {
  return points.reduce((best, point) => (Math.hypot(point[0] - to[0], point[1] - to[1]) < Math.hypot(best[0] - to[0], best[1] - to[1]) ? point : best))
}
