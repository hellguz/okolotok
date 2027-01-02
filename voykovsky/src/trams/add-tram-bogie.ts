import { Vector3 } from 'three/webgpu'
import { findBone } from './find-bone'
import type { TramKit } from './tram-kit'
import type { PaintName } from './tram-paints'

interface Options { kit: TramKit; index: number; x: number; wheelbase: number; wheelRadius: number; rail: number; rim?: PaintName }

/** Bogie with a frame, springs, rail brakes and two axles whose wheels stand on the rails */
export function addTramBogie({ kit, index, x, wheelbase, wheelRadius, rail, rim = 'iron' }: Options) {
  const { parts, bones, isNear } = kit
  parts.use({ bone: findBone({ bones, name: `bogie${index}` }), paint: 'under' })
  const half = wheelbase / 2
  for (const side of [1, -1]) {
    const [near, away] = [side * 0.88, side * 1].sort((a, b) => a - b)
    parts.box({ min: [x - half - 0.2, wheelRadius - 0.02, near], max: [x + half + 0.2, wheelRadius + 0.14, away], bevel: isNear ? 0.02 : 0 })
    if (!isNear) continue
    parts.box({ min: [x - 0.42, 0.06, side * rail - 0.05], max: [x + 0.42, 0.2, side * rail + 0.05] })
    for (const spot of [-0.2, 0.2]) parts.tube({ path: [new Vector3(x + spot, 0.42, side * 0.94), new Vector3(x + spot, 0.66, side * 0.94)], radius: 0.07, sides: 10 })
  }
  parts.box({ min: [x - 0.3, 0.22, -0.9], max: [x + 0.3, 0.34, 0.9] })
  for (const [letter, way] of [['a', 1], ['b', -1]] as const) addAxle({ kit, bone: `axle${index}${letter}`, x: x + way * half, wheelRadius, rail, rim })
}

function addAxle({ kit: { parts, bones, isNear }, bone, x, wheelRadius, rail, rim }: { kit: TramKit; bone: string; x: number; wheelRadius: number; rail: number; rim: PaintName }) {
  const sides = isNear ? 28 : 10
  parts.use({ bone: findBone({ bones, name: bone }) })
  for (const side of [1, -1]) {
    const spot = (z: number) => new Vector3(x, wheelRadius, side * z)
    parts.use({ paint: 'iron' })
    parts.tube({ path: [spot(rail - 0.03), spot(rail - 0.005)], radius: wheelRadius + 0.022, sides, hasEnds: true })
    if (rim !== 'iron') {
      parts.use({ paint: rim })
      parts.tube({ path: [spot(rail + 0.07), spot(rail + 0.0765)], radius: wheelRadius * 0.97, sides, hasEnds: true })
      parts.use({ paint: 'iron' })
    }
    parts.tube({ path: [spot(rail + 0.075), spot(rail + 0.078)], radius: wheelRadius * 0.8, sides, hasEnds: true })
    parts.tube({ path: [spot(rail + 0.07), spot(rail + 0.12)], radius: 0.085, sides: isNear ? 12 : 6, hasEnds: true })
    parts.use({ paint: 'tread' })
    parts.tube({ path: [spot(rail - 0.005), spot(rail + 0.075)], radius: wheelRadius, sides, hasEnds: true })
    if (!isNear) continue
    // bolts, so that the wheel is seen to turn
    parts.use({ paint: 'steel' })
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2
      const at = spot(rail + 0.077).add(new Vector3(Math.cos(angle) * 0.15, Math.sin(angle) * 0.15, 0))
      parts.tube({ path: [at, at.clone().add(new Vector3(0, 0, side * 0.014))], radius: 0.014, sides: 6, hasEnds: true })
    }
  }
}
