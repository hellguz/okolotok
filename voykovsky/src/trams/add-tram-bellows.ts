import { Vector3 } from 'three/webgpu'
import { findBone } from './find-bone'
import type { Place, TramParts } from './tram-parts'
import type { TramKit } from './tram-kit'
import { vityazShape } from './vityaz-shape'
import type { VityazShell } from './vityaz-shell'

const folds = 9
const depth = 0.045
const inset = 0.07
const top = 3.02
const bottom = 0.3

/** Rubber folds between two bodies, stretched between both bones, with the round floor plate inside; x is the joint */
export function addTramBellows({ kit: { parts, bones, isNear }, shell, x, half, back, ahead }: { kit: TramKit; shell: VityazShell; x: number; half: number; back: string; ahead: string }) {
  const [first, second] = [back, ahead].map((name) => findBone({ bones, name }))
  const steps = isNear ? folds * 2 : 2
  const rings = Array.from({ length: steps + 1 }, (_, i) => {
    const isOut = !isNear || i % 2 === 1
    return createRing({ shell, x: x - half + (half * 2 * i) / steps, offset: -inset - (isOut ? 0 : depth) })
  })
  for (const isInward of isNear ? [false, true] : [false]) {
    parts.use({ paint: isInward ? 'partition' : 'bellows' })
    for (let i = 1; i <= steps; i++) for (let k = 1; k < rings[i].length; k++) addFold({ parts, rings, i, k, steps, first, second, isInward })
  }
  parts.use({ paint: 'gap' })
  for (const [i, bone, way] of [[0, first, 1], [steps, second, -1]]) {
    // dark collar between the end of the body and the folds
    parts.use({ bone })
    const outer = createRing({ shell, x: x - half * way, offset: 0 })
    const normal = new Vector3(way, 0, 0)
    for (let k = 1; k < outer.length; k++) parts.flat({ corners: [outer[k - 1].position, outer[k].position, rings[i][k].position, rings[i][k - 1].position], normal })
  }
  parts.use({ bone: first, paint: 'floorInside' })
  parts.box({ min: [x - half - 0.05, 0.3, -0.75], max: [x + half + 0.05, vityazShape.floor + 0.006, 0.75] })
}

/** Outline from the lower right over the roof to the lower left */
function createRing({ shell, x, offset }: { shell: VityazShell; x: number; offset: number }): Place[] {
  const heights = [bottom, 0.9, 1.6, 2.3, 2.75, 2.93]
  const right = heights.map((y) => shell.place({ side: 1, along: x, y, offset }))
  const left = heights.map((y) => shell.place({ side: -1, along: x, y, offset })).reverse()
  const up = new Vector3(0, 1, 0)
  const corners = [0.8, -0.8].map((z) => ({ position: new Vector3(x, top + offset + inset, z), normal: up }))
  return [...right, ...corners, ...left]
}

/** One face of a fold: flat across the fold, so that light and shade alternate */
function addFold({ parts, rings, i, k, steps, first, second, isInward }: { parts: TramParts; rings: Place[][]; i: number; k: number; steps: number; first: number; second: number; isInward: boolean }) {
  const lean = steps > 2 ? (i % 2 === 1 ? -0.8 : 0.8) : 0
  const [a, b, c, d] = [[i - 1, k - 1], [i, k - 1], [i, k], [i - 1, k]].map(([ring, at]) => {
    const { position, normal } = rings[ring][at]
    const tilted = normal.clone().add(new Vector3(lean, 0, 0)).normalize()
    return { position, normal: isInward ? tilted.negate() : tilted }
  })
  // both ends of a fold hang on their own share of the joint
  parts.quadBetween({ corners: [a, b, c, d], first, second, shares: [(i - 1) / steps, i / steps, i / steps, (i - 1) / steps] })
}
