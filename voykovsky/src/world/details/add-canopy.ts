import { Color, MathUtils, Vector3 } from 'three/webgpu'
import type { Point2 } from '../area'
import type { FacadeJob } from '../facade-job'
import { scatter } from '../scatter'
import type { CanopyDetail, Spot } from './wall-detail'

const across = 10
/** Steps down the strip that is bent at the free edge */
const foldSteps = 4
/** Metres of the edge on both sides of a tear that bend with it */
const tearReach = 0.3
/** Length of the slow bends of that strip */
const bendLength = 0.55
const thickness = 0.012
/** Points per rib of corrugated sheet */
const perRib = 6

/** Sloping sheet roof on a light frame, flat or corrugated, with a bent free edge */
export function addCanopy({ job: { face, layers, traces, soiling }, item }: { job: FacadeJob; item: CanopyDetail }) {
  const { corners, wave: [depth, pitch] = [0, 0.7], droop = 0, tears = [], layer = 'metal' } = item
  const [a, b, c, d] = corners.map(([u, y, out]: Spot) => face.point(u, y, out))
  const colour = new Color(item.colour)
  const length = d.distanceTo(c)
  const count = Math.max(Math.round((length / pitch) * (depth ? perRib : 1)), 1)
  const out = d.clone().sub(a).setY(0).normalize()
  const points = Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count
    const [near, far] = [a.clone().lerp(b, t), d.clone().lerp(c, t)]
    const rise = Math.sin((i / perRib) * Math.PI * 2) * depth
    const sheet = Array.from({ length: across + 1 }, (_, k) => near.clone().lerp(far, k / across).add(new Vector3(0, rise + dentOf({ i, k, depth }), 0)))
    if (!droop) return sheet
    const drop = foldAt({ at: t * length, length, droop, tears })
    const edge = sheet[across]
    // the strip curls: outwards first, then down and a little back
    const fold = Array.from({ length: foldSteps }, (_, k) => {
      const s = (k + 1) / foldSteps
      return edge.clone().addScaledVector(out, 0.03 * Math.sin(s * Math.PI * 0.8) + 0.05 * s * (slowScatter({ at: t * length, seed: 31 }) - 0.6)).add(new Vector3(0, -drop * s, 0))
    })
    return [...sheet, ...fold]
  })
  layers[layer].grid({ points, colour })
  traces.addShelter([a, b, c, d].map((spot) => spot.clone().add(new Vector3(0, -depth - 0.05, 0))))
  traces.addStain({ a, b, down: 0.5, side: 0.12, strength: 0.5 * soiling, damp: 0.4 })
  layers[layer].grid({ points: points.map((row) => row.map((p) => p.clone().sub(new Vector3(0, thickness, 0))).reverse()), colour })
  if (!item.frame) return
  const steel = new Color(item.frame)
  const drop = new Vector3(0, -depth - 0.03, 0)
  const rafters = Math.ceil(length / 2.4)
  const bars = Array.from({ length: rafters + 1 }, (_, i) => [a.clone().lerp(b, i / rafters), d.clone().lerp(c, i / rafters)])
  bars.push([a, b], [a.clone().lerp(d, 0.86), b.clone().lerp(c, 0.86)])
  for (const [from, to] of bars) layers.metal.tube({ path: [from.clone().add(drop), to.clone().add(drop)], radii: [0.022, 0.022], sides: 4, colour: steel })
}

/** Thin sheet that people and snow have pushed in */
function dentOf({ i, k, depth }: { i: number; k: number; depth: number }) {
  if (k === 0) return 0
  return (scatter(Math.floor(i / 2), k + 50) - 0.5) * Math.min(depth, 0.012) * 0.5
}

/** Height of the bent strip at one place of the edge */
function foldAt({ at, length, droop, tears }: { at: number; length: number; droop: number; tears: Point2[] }) {
  const uneven = droop * (0.8 + 0.3 * slowScatter({ at, seed: 8 }) + 0.04 * slowScatter({ at: at * 3, seed: 9 }))
  return tears.reduce((height, [share, extra]) => {
    const near = Math.max(1 - Math.abs(at - share * length) / tearReach, 0)
    return Math.max(height + extra * near * (0.86 + 0.14 * slowScatter({ at: at * 4, seed: 12 })), 0.01)
  }, uneven)
}

/** Random value that changes without steps along the edge */
function slowScatter({ at, seed }: { at: number; seed: number }) {
  const place = at / bendLength
  const cell = Math.floor(place)
  return MathUtils.lerp(scatter(cell, seed), scatter(cell + 1, seed), MathUtils.smoothstep(place - cell, 0, 1))
}
