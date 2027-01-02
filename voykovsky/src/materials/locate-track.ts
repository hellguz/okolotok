import type { Node } from 'three/webgpu'
import { cos, float, Fn, hash, If, int, ivec2, max, min, mix, mx_noise_float, select, sin, smoothstep, step, texture, uint, vec2, vec3, vec4 } from 'three/tsl'
import { turning } from '../weather/sweep-tracks'
import { trackMapLayout, type TrackMap } from './create-track-map'
import { tramJoints } from './create-tram-slabs'

/** Metres between the middles of two tracks up to which their switch or crossing lies in asphalt, and how much that differs from slab to slab */
const crossing = { width: 1.95, step: 0.4, ragged: 0.08 }
/** Distance to the middle between two tracks where there is no second one */
const alone = 9
/** Added to that distance where the next track lies on the other side of the nearest one */
const outside = 10

/** Where a place on the ground lies on the tram track nearest to it: metres along and across, heading of the track, metres to the middle between it and the next track, whether it lies in the asphalt of a switch or crossing, and whether the next track is on the other side of the nearest one; only looked up where isNeeded */
export function locateTrack({ map, place, isNeeded }: { map: TrackMap; place: Node<'vec2'>; isNeeded: Node<'bool'> }) {
  const found = Fn(() => {
    const result = vec4(0, 0, 0, alone).toVar()
    If(isNeeded, () => {
      const cell = ivec2(place.sub(vec2(map.west, map.north)).div(trackMapLayout.cell).floor())
      const cellTracks = texture(map.cells).load(cell).toVar()
      const pair = uint(cellTracks.r).toVar()
      const tracks = [pair.bitAnd(uint(65535)), pair.shiftRight(uint(16)), uint(cellTracks.g)].map((index) => measure({ map, place, index: int(index) }).toVar())
      // a track counts as further away beyond its end
      const [first, second, third] = tracks.map((track) => vec2(track.y, track.w).length().toVar())
      const isFirst = first.lessThanEqual(min(second, third))
      const isSecond = second.lessThanEqual(third)
      const own = select(isFirst, tracks[0], select(isSecond, tracks[1], tracks[2])).toVar()
      const others = [select(isFirst, tracks[1], tracks[0]), select(isFirst.or(isSecond), tracks[2], tracks[1])].map((other) => compare({ place, own, other }))
      const [a, b] = others
      const seam = min(a.seam, b.seam).add(a.isOutside.and(b.isOutside).select(outside, 0))
      result.assign(vec4(own.xyz, select(a.isCrossed.or(b.isCrossed), float(-1), seam)))
    })
    return result
  })().toVar()
  const heading = found.z
  const isOutside = step(outside, found.w)
  return { at: found.xy, dir: vec2(cos(heading), sin(heading)), seam: found.w.sub(isOutside.mul(outside)).abs(), isCrossed: step(found.w, -0.5), isOutside }
}

/** In x and y metres from the middle of the two nearest tram tracks at most about 6 metres away, more where there is none; in z to the nearest, less where two of them part, so that what lies in the corner has a round end. For all kinds of ground, with half the reads of locateTrack */
export function findBesideTracks({ map, place, isNeeded }: { map: TrackMap; place: Node<'vec2'>; isNeeded: Node<'bool'> }) {
  const found = vec3(100).toVar()
  If(isNeeded, () => {
    const pair = uint(texture(map.cells).load(ivec2(place.sub(vec2(map.west, map.north)).div(trackMapLayout.cell).floor())).r).toVar()
    If(pair.greaterThan(uint(0)), () => {
      const [first, second] = [pair.bitAnd(uint(65535)), pair.shiftRight(uint(16))].map((index) => measure({ map, place, index: int(index) }).toVar())
      const [one, other] = [first, second].map((track) => track.yw.length().toVar())
      // the same sum as for raised snow (weather/sweep-tracks.ts): how far the ways to both tracks point apart
      const apart = cos(first.z.sub(second.z)).mul(first.y.sign()).mul(second.y.sign()).negate().toVar()
      const { facing, parting, metres, reach } = turning
      const further = smoothstep(facing.full, facing.none, apart).mul(reach)
      const meeting = one.sub(other).abs().add(further).negate().add(metres).max(0).div(metres).toVar()
      const cut = meeting.mul(meeting).mul(metres / 4).mul(smoothstep(parting.none, parting.full, apart))
      found.assign(vec3(one, other, min(one, other).sub(cut)))
    })
  })
  return found
}

/** How another track lies to the nearest one: metres to the middle between them, whether the place is in the asphalt where they cross or part, and whether the other track is on the far side of the nearest one */
function compare({ place, own, other }: { place: Node<'vec2'>; own: Node<'vec4'>; other: Node<'vec4'> }) {
  const beside = other.y.mul(cos(own.z.sub(other.z)).sign()).toVar()
  const beyond = max(own.w, other.w).toVar()
  // the asphalt ends at another slab in each row, with a crumbled edge (photo 1292213524530569)
  const slab = own.y.div(tramJoints.inner * 2).round()
  const uneven = hash(slab.add(700)).sub(0.5).mul(crossing.step).add(mx_noise_float(place.mul(7)).mul(crossing.ragged)).toVar()
  const isFar = own.y.mul(beside).greaterThan(0).and(min(own.y.abs(), beside.abs()).greaterThan(tramJoints.rail)).toVar()
  const isCrossed = own.y.sub(beside).abs().lessThan(uneven.add(crossing.width)).and(beyond.lessThan(uneven.mul(3).add(0.7))).and(isFar.not())
  // beyond the start of a branch there is no strip between two tracks
  const isOutside = isFar.or(beyond.greaterThan(0.01))
  const gap = vec2(other.y, other.w).length().sub(vec2(own.y, own.w).length()).mul(0.5)
  return { seam: select(isOutside, float(alone), min(gap, alone)), isCrossed, isOutside }
}

/** Metres along and across the piece of track that starts at a point, its heading, and metres beyond the end of the track */
function measure({ map, place, index }: { map: TrackMap; place: Node<'vec2'>; index: Node<'int'> }) {
  const [a, b] = [index, index.add(1)].map((at) => loadPoint({ map, index: at }).toVar())
  // the cell only knows the piece nearest to its middle, which may be one off
  const shift = select(aheadOf({ place, point: b }).greaterThan(0), int(1), select(aheadOf({ place, point: a }).lessThan(0), int(-1), int(0)))
  const [c, d] = [index.add(shift), index.add(shift).add(1)].map((at) => loadPoint({ map, index: int(max(float(at), 0)) }).toVar())
  const isOnTrack = d.w.greaterThan(c.w)
  const [from, to] = [select(isOnTrack, c, a).toVar(), select(isOnTrack, d, b).toVar()]
  const [passed, left] = [aheadOf({ place, point: from }).toVar(), aheadOf({ place, point: to }).negate().toVar()]
  const share = passed.div(passed.add(left)).clamp().toVar()
  const middle = mix(from.xy, to.xy, share)
  const heading = mix(vec2(cos(from.z), sin(from.z)), vec2(cos(to.z), sin(to.z)), share).normalize().toVar()
  const offset = place.sub(middle).toVar()
  const across = offset.y.mul(heading.x).sub(offset.x.mul(heading.y))
  const beyond = max(max(passed.negate(), left.negate()), 0)
  return select(index.equal(int(0)), vec4(0, 100, 0, 100), vec4(mix(from.w, to.w, share), across, heading.y.atan(heading.x), beyond))
}

/** Metres that a place lies beyond a point of the track */
function aheadOf({ place, point }: { place: Node<'vec2'>; point: Node<'vec4'> }) {
  return place.sub(point.xy).dot(vec2(cos(point.z), sin(point.z)))
}

function loadPoint({ map, index }: { map: TrackMap; index: Node<'int'> }) {
  return texture(map.points).load(ivec2(index.mod(int(trackMapLayout.width)), index.div(int(trackMapLayout.width))))
}
