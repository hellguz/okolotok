import type { Node } from 'three/webgpu'
import { attribute, float, max, normalGeometry, positionGeometry, smoothstep, varying } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { carCare } from '../weather/pick-car-care'

/** The windows of a vehicle: where its material shows glass, and the lower and upper edge of its side windows in metres */
export interface Panes { glass: Node<'float'>; low: Node<'float'>; top: Node<'float'> }

/** Metres of snow on open ground between which it has clung to side windows */
const deep = { from: 0.12, to: 0.5 }
/** How far from the lower and the upper edge snow and frost reach, as shares of a window */
const reach = { low: 0.42, top: 0.34 }
/** Most of the thin frost between them */
const film = 0.5

/** Share of snow and frost on the side windows of cars that nobody has used: thick at the bottom, some below the roof, a thin film between them with clear streaks where drops ran. grain is a noise that the material has already read */
export function findPaneSnow({ environment, panes: { glass, low, top }, grain }: { environment: Environment; panes: Panes; grain: Node<'float'> }): Node<'float'> {
  const { carSnow, carShares, snowDepth } = environment.uniforms
  const chance = attribute<'vec4'>('finish', 'vec4').w
  const isUnused = chance.mul(carCare.uses).add(carCare.usesFrom).fract().greaterThanEqual(carShares.z)
  const own = chance.mul(17.3).fract().mul(0.5).add(0.5)
  const isUpright = smoothstep(0.66, 0.5, normalGeometry.y)
  const amount = varying(float(isUnused).mul(own).mul(carSnow.z.clamp()).mul(smoothstep(deep.from, deep.to, snowDepth)).mul(isUpright))
  const [bottom, height] = [low, top.sub(low)]
  const up = positionGeometry.y.sub(bottom).div(height)
  const along = positionGeometry.x.add(chance.mul(31))
  const waves = along.mul(5.3).sin().mul(along.mul(13.7).sin()).mul(0.5).add(0.5)
  const heaped = smoothstep(0, 0.09, amount.mul(reach.low).mul(waves.mul(0.55).add(grain.mul(0.9)).add(0.25)).sub(up))
  const hanging = smoothstep(0, 0.09, up.sub(float(0.92).sub(amount.mul(reach.top).mul(waves.oneMinus().mul(0.5).add(grain.mul(0.5))))))
  // drops ran straight down, some only half the way
  const wavering = along.add(up.mul(9).add(chance.mul(6)).sin().mul(0.006)).add(grain.mul(0.02))
  const drops = wavering.mul(29).sin().add(wavering.mul(67).sin().mul(0.7)).sub(wavering.mul(11).sin().mul(0.5).add(0.5).mul(up.oneMinus()).mul(0.9))
  const streaks = smoothstep(0.7, 1.5, drops)
  const frost = smoothstep(0.15, 0.75, grain.add(up.sub(0.5).abs().mul(0.7)).add(waves.mul(0.2)).sub(0.1)).mul(streaks.oneMinus()).mul(film)
  return max(max(heaped, hanging), frost).mul(smoothstep(0, 0.4, amount)).mul(glass)
}
