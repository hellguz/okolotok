import type { Node } from 'three/webgpu'
import { If, int, max, mix, positionWorld, texture } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { addPrintMarks } from '../prints/add-print-marks'
import { isOpen } from '../weather/is-open'
import { readShelter } from '../weather/read-shelter'
import { addFloatingLeaves } from './add-floating-leaves'
import { addFloatingSeeds } from './add-floating-seeds'
import { addFluff } from './add-fluff'
import { addFrost } from './add-frost'
import { addLeaves } from './add-leaves'
import { addWater } from './add-water'
import { findWheels } from './find-wheels'
import { leafCover, leafCrust } from './leaf-cover'
import { laySnow } from './lay-snow'
import { mirrorShare, snowWater, snowWaterMirrors, standingWater } from './standing-water'
import type { Variable } from './variable'

interface Ground { colour: Variable<'vec3'>; relief: Variable<'vec3'>; rough: Variable<'float'>; gloss: Variable<'float'> }

export interface GroundCover {
  at: Node<'vec2'>
  ground: Ground
  shares: { asphalt: Node<'float'>; paving: Node<'float'>; soil: Node<'float'>; lawn: Node<'float'>; tram: Node<'float'> }
  /** Metres from the middle of the two nearest tram tracks, only read in snow */
  besideTracks: Node<'vec3'>
  /** 0 on the tram bed */
  besideTram: Node<'float'>
  /** 0 in joints, 1 on stones */
  height: Node<'float'>
  byKerb: Node<'float'>
  /** 1 at the edge of a lawn or bed to 0 about 1.5 metres away from it */
  byLawn: Node<'float'>
  /** 0 in yards, about 1 on streets, 2 on the avenue */
  busy: Node<'float'>
  /** Busy streets nearby, 1 on the avenue to 0 some metres beside a street; only read where snow is dirty */
  traffic: Node<'float'>
  /** Green of the kinds map: lighter than 0.53 where wheels polish the asphalt */
  wear: Node<'float'>
  environment: Environment
}

/** open is 0 under a roof, broad the picture of drifts, wheels 1 in the middle of a wheel track */
interface Found { open: Node<'float'>; broad: Node<'vec4'>; wheels: Node<'float'> }

/** Lays water, puddles, frost and snow over the finished ground by changing its four values; costs one comparison each in dry weather */
export function coverGround(cover: GroundCover) {
  const { wetness, snowCover, litter, fluff, pollen, frost } = cover.environment.uniforms
  const { hasSnow, hasWetness, hasLeaves } = config.weather
  leafCover.assign(0)
  leafCrust.assign(0)
  if (hasLeaves) If(litter.greaterThan(0), () => addLeaves(cover))
  if (hasLeaves) If(fluff.greaterThan(0), () => addFluff(cover))
  if (!hasSnow && !hasWetness) return
  if (config.prints.isOn) addPrintMarks(cover)
  If(wetness.add(snowCover).add(frost).greaterThan(0), () => {
    const found = readShelter({ environment: cover.environment, place: positionWorld }).toVar()
    const open = isOpen({ environment: cover.environment, place: positionWorld, found }).toVar()
    const broad = texture(cover.environment.cover.tile, cover.at.div(23)).depth(int(0)).toVar()
    const wheels = findWheels(found.gba).toVar()
    if (hasWetness) If(wetness.greaterThan(0), () => addWater({ ...cover, open, broad, wheels }))
    // both look for standing water themselves, which rain along kerbs and a flood also bring without puddles
    if (hasWetness && hasLeaves) If(litter.greaterThan(0), () => addFloatingLeaves(cover))
    if (hasWetness && hasLeaves) If(fluff.add(pollen).greaterThan(0), () => addFloatingSeeds(cover))
    if (hasSnow) If(frost.greaterThan(0), () => addFrost(cover))
    if (hasSnow) If(snowCover.greaterThan(0), () => addSnow({ ...cover, open, broad, ways: found.gba }))
  })
}

function addSnow({ at, ground, shares, besideTracks, height, byKerb, busy, traffic, environment, open, broad, ways }: GroundCover & Omit<Found, 'wheels'> & { ways: Node<'vec3'> }) {
  const share = laySnow({ at, ground, shares, besideTracks, height, byKerb, busy, traffic, environment, open, broad, ways })
  standingWater.mulAssign(share.oneMinus())
  mirrorShare.assign(mix(mirrorShare.mul(share.oneMinus()), snowWaterMirrors, snowWater))
  standingWater.assign(max(standingWater, snowWater))
}
