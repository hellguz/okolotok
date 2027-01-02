import type { Node } from 'three/webgpu'
import { attribute, float, max, mix, normalGeometry, positionGeometry, select, smoothstep, varying } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { carCare } from '../weather/pick-car-care'

/** Metres below the top of the windscreen at which the roof begins, and how far bonnets face up at least */
const roofDepth = 0.12
const low = { from: 0.9, to: 0.95 }
/** Share of the snow that stays in corners of cars whose owners cleared them */
const rest = 0.12

/** Share of the snow on a car that has neither slid off nor been cleared, by the same rules as the blocks of snow in plan-car-snow.ts; top is the height of the top of its windscreen */
export function findCarCover({ environment, top }: { environment: Environment; top: Node<'float'> }): Node<'float'> {
  const { carSnow, carShares } = environment.uniforms
  const chance = attribute<'vec4'>('finish', 'vec4').w
  const kind = chance.mul(carCare.spread).fract()
  const use = chance.mul(carCare.uses).add(carCare.usesFrom).fract()
  const isDug = use.lessThan(carShares.y)
  const isScraped = use.lessThan(carShares.z)
  const isHeld = kind.lessThan(carCare.holds)
  const glass = select(isScraped, float(rest), select(isHeld, carSnow.z, carSnow.x))
  const bonnet = select(isDug, float(rest), select(isHeld, carSnow.w, carSnow.y))
  const [isRoof, isLow] = [smoothstep(-0.02, 0.02, positionGeometry.y.sub(top.sub(roofDepth))), smoothstep(low.from, low.to, normalGeometry.y)]
  return varying(max(isRoof, mix(glass, bonnet, isLow)))
}
