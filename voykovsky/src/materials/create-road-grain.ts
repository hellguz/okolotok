import { MathUtils, type Node } from 'three/webgpu'
import { floor, fract, fwidth, hash, max, mix, smoothstep, step, vec2 } from 'three/tsl'
import { groundNoise } from './ground-noise'
import type { GroundNoise } from './read-ground-noise'
import type { GroundArrays } from './load-ground-arrays'
import { sampleGroundDetail } from './sample-ground-layer'

/** Most streets run along or across this direction, and so do their cracks */
const crackTurn = -23 * MathUtils.DEG2RAD
/** Metres between the lines on which a crack may lie */
const crackPitch = vec2(4.3, 5.7)

/** Brightness of old asphalt around 1: stains, fine speckle and cracks, some of them sealed; freshness 1 leaves few cracks, whose own darkness is given as well; noise is that of the ground where it has one to read, see readGroundNoise */
export function createRoadGrain({ arrays, at, large, medium, freshness, noise = groundNoise }: { arrays: GroundArrays; at: Node<'vec2'>; large: Node<'float'>; medium: Node<'float'>; freshness: Node<'float'>; noise?: GroundNoise }) {
  // the scan is 30 metres wide; at full strength its stains look like clouds
  const stains = sampleGroundDetail({ arrays, name: 'asphalt-large', turn: 0.9 }).clamp(0.4, 1.6).mul(0.3).add(0.7)
  const fine = noise(at.mul(3), 3)
  const speckle = fine.mul(0.07).add(noise(at.mul(12), 12).mul(0.08)).add(1)
  const cracks = createCracks({ at, large, medium, fine, noise }).mul(freshness.mul(0.7).oneMinus())
  return { tone: stains.mul(speckle).mul(cracks.oneMinus()), cracks }
}

/** Broken, wandering lines along and across the street, darkness 0 to 1 */
function createCracks({ at, large, medium, fine, noise }: { at: Node<'vec2'>; large: Node<'float'>; medium: Node<'float'>; fine: Node<'float'>; noise: GroundNoise }) {
  const [cos, sin] = [Math.cos(crackTurn), Math.sin(crackTurn)]
  const turned = vec2(at.x.mul(cos).add(at.y.mul(sin)), at.y.mul(cos).sub(at.x.mul(sin)))
  // in the photos a crack runs nearly straight for many metres and only its edge is jagged
  const jag = noise(at.mul(9), 9)
  const wander = vec2(medium, medium.negate()).mul(0.12).add(vec2(fine, fine.negate()).mul(0.05)).add(vec2(jag, jag.negate()).mul(0.025)).add(large.mul(0.5))
  const cell = turned.add(wander).div(crackPitch)
  const id = floor(cell).add(vec2(9000, 21000))
  // every line lies somewhere else in its strip, and more than half of them are missing
  const place = vec2(hash(id.x), hash(id.y)).mul(0.7).add(0.15)
  const away = fract(cell).sub(place).abs().mul(crackPitch)
  const chance = vec2(hash(id.x.add(51)), hash(id.y.add(51)))
  const half = mix(vec2(0.004), vec2(0.009), step(0.85, chance))
  const blur = fwidth(turned).max(1e-4)
  const reach = max(blur, half)
  const line = smoothstep(reach.add(half), half.mul(0.4), away).mul(half.div(reach)).mul(step(0.55, chance))
  // each crack ends somewhere
  const lasts = vec2(smoothstep(-0.12, 0, medium), smoothstep(0.12, 0, medium))
  const shown = line.mul(lasts)
  return max(shown.x, shown.y).mul(0.6)
}
