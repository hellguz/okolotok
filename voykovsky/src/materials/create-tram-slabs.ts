import type { Node } from 'three/webgpu'
import { dFdx, dFdy, floor, fract, hash, max, min, mix, mx_noise_float, positionWorld, select, sign, smoothstep, step, vec2, vec3 } from 'three/tsl'
import { createTramWeeds } from './create-tram-weeds'
import type { GroundArrays } from './load-ground-arrays'
import { sampleGroundDetail, sampleGroundLayer } from './sample-ground-layer'

/** Metres along the track of one concrete slab (photos 1292213524530569 and 304783617953452) */
const slabLength = 0.36
/** The lighter, longer slabs along the platform (photos 304783617953452 and 343798917121396) */
const edgeSlab = { length: 0.6, light: 1.35, uneven: 0.09 }
/** Large slabs level with the asphalt of the side street, one across the gauge and one between the tracks, lighter than the road (photos 1180019749487786 and 456602712075093) */
const largeSlab = { length: 3, light: 1.5, uneven: 0.2 }
/** Metres from the middle of the track: joints between the three slabs that fill the gauge, the inner edge of the rail, and the outer edge where the slabs beside the track start (photo 1292213524530569) */
export const tramJoints = { inner: 0.235, rail: 0.705, outer: 0.84, pitch: 0.66 }
/** Strips between two tracks get filled with dirt and weeds instead of slabs from the first to the second width */
const narrowest = { from: 0.29, to: 0.17 }
/** Half the width of the bare joints along and across, and how much weeds widen the ones along the track */
const jointHalf = vec2(0.009, 0.018)
const weedHalf = 0.05
const slabColour = vec3(0.115, 0.106, 0.088)
const weedColour = vec3(0.042, 0.06, 0.02)
const dirtColour = vec3(0.036, 0.031, 0.024)

/** Dirty concrete slabs between tram rails with dark joints and broken lines of weeds; at is metres along and across the nearest track, dir its heading, seam the metres to the middle between it and the next track. isSmooth marks the large slabs, which only have joints across the track, isClean thins out the weeds, as at the stop, isEdge marks the side of a track towards the platform, where one row of large slabs ends the bed; cover tells where that row lies */
export function createTramSlabs({ arrays, at, dir, seam, isSmooth, isClean, isEdge }: { arrays: GroundArrays; at: Node<'vec2'>; dir: Node<'vec2'>; seam: Node<'float'>; isSmooth: Node<'float'>; isClean: Node<'float'>; isEdge: Node<'float'> }) {
  const concrete = sampleGroundLayer({ arrays, name: 'asphalt', turn: 1.3 })
  const p = positionWorld.xz
  const isEdgeSlab = isEdge.mul(step(tramJoints.outer, at.y.abs()))
  const isSmall = isSmooth.oneMinus()
  const length = mix(mix(slabLength, edgeSlab.length, isEdgeSlab), largeSlab.length, isSmooth)
  const row = at.x.div(length)
  const crumbs = mx_noise_float(p.mul(14))
  const ragged = crumbs.mul(0.5).add(1)
  const { column, edge: columnEdge, isFilled } = placeColumns({ across: at.y, seam, uneven: crumbs.mul(0.05).add(mx_noise_float(p.mul(1.7)).mul(0.09)) })
  const edge = vec2(fract(row).sub(0.5).abs().sub(0.5).abs().mul(length), min(columnEdge, seam))
  // measured on the ground, because the place along the track jumps between two tracks
  const [stepX, stepY] = [dFdx(p), dFdy(p)]
  const blur = vec2(stepX.dot(dir).abs().add(stepY.dot(dir).abs()), stepX.dot(dir.yx.mul(vec2(-1, 1))).abs().add(stepY.dot(dir.yx.mul(vec2(-1, 1))).abs()))
  const weeds = createTramWeeds({ at: p }).mul(isClean.oneMinus())
  const half = jointHalf.add(vec2(weeds.mul(0.006), weeds.mul(weedHalf))).mul(ragged)
  const gap = smoothstep(half.add(blur).add(0.005), half.sub(blur), edge)
  // joints thinner than a pixel fade to their share of the surface
  const strength = half.mul(2).div(max(blur, half.mul(2)))
  // each slab along the platform reaches a little further out than the next, and weeds grow against the asphalt
  const slabEnd = hash(floor(row).add(8000)).sub(0.5).mul(edgeSlab.uneven).add(tramJoints.outer + tramJoints.pitch - 0.04)
  const past = at.y.abs().sub(slabEnd).mul(isEdgeSlab)
  const joint = max(gap.x.mul(strength.x), max(max(gap.y.mul(strength.y), isFilled), smoothstep(0, 0.02, past)).mul(isSmall))
  // dirt gathers along the joints and lies in patches over whole stretches
  const rim = smoothstep(half.y.add(0.07), half.y, edge.y).mul(isSmall)
  const grime = smoothstep(-0.35, 0.55, mx_noise_float(p.mul(0.5).add(20)).add(mx_noise_float(p.mul(2.3)).mul(0.6))).mul(0.35).add(rim.mul(0.3))
  const tone = hash(floor(row).add(column.mul(isSmall).mul(131)).add(5000)).sub(0.5).mul(mix(0.35, largeSlab.uneven, isSmooth)).add(1).mul(mix(mix(1, edgeSlab.light, isEdgeSlab), largeSlab.light, isSmooth))
  const slab = slabColour.mul(tone).mul(grime.oneMinus()).mul(concrete.detail.mul(0.6).add(0.55))
  const tuft = weedColour.mul(sampleGroundDetail({ arrays, name: 'grass' }).mul(1.1)).mul(ragged.mul(0.5).add(0.5))
  const filling = mix(dirtColour, tuft, smoothstep(0.12, 0.4, weeds))
  return {
    colour: mix(slab, filling, joint),
    relief: concrete.relief.mul(vec3(0.6, 1, 0.6)),
    rough: mix(concrete.rough, 0.95, joint),
    cover: smoothstep(0.055, 0.02, past.add(crumbs.mul(0.035))),
  }
}

/** Rows of slabs beside each other: the number of the row, metres to its nearest long joint, and strips too narrow for a slab before the middle between two tracks, which start and end unevenly */
function placeColumns({ across, seam, uneven }: { across: Node<'float'>; seam: Node<'float'>; uneven: Node<'float'> }) {
  const { inner, rail, outer, pitch } = tramJoints
  const off = across.abs()
  const isBetweenRails = off.lessThan((rail + outer) / 2)
  const row = off.sub(outer).div(pitch).max(0)
  const outerEdge = fract(row).sub(0.5).abs().sub(0.5).abs().mul(pitch)
  const edge = select(isBetweenRails, min(off.sub(inner).abs(), off.sub(rail).abs()), outerEdge)
  const column = select(isBetweenRails, off.greaterThan(inner).select(1, 0), floor(row).add(2)).mul(sign(across))
  const width = fract(row).mul(pitch).add(seam)
  return { column, edge, isFilled: select(isBetweenRails, 0, smoothstep(narrowest.from, narrowest.to, width.add(uneven))) }
}
