import { Color, Vector3 } from 'three/webgpu'
import { createRandom } from '../../geometry/create-random'
import type { Area } from '../area'
import { Spot, type Point3 } from '../street/spot'
import type { StreetParts } from '../street/street-parts'
import { layPath } from './lay-path'
import type { RailwayTrack } from './railway'
import { slicePath } from './slice-path'

const pitch = 0.543
/** Top of a concrete sleeper from its middle to its end: metres aside, height above the ground */
const top: [number, number][] = [[-1.35, 0.152], [-1.05, 0.192], [-0.5, 0.192], [-0.3, 0.165], [0.3, 0.165], [0.5, 0.192], [1.05, 0.192], [1.35, 0.152]]
const half = { top: 0.088, base: 0.14 }
const rail = 0.797
/** Concrete under the same rust as the gravel */
const concrete = ['#6f6153', '#665849', '#75685a', '#5e5144'].map((colour) => new Color(colour))
const timber = ['#3d3229', '#463a30', '#352b24', '#50443a'].map((colour) => new Color(colour))
const iron = new Color('#4a3a30')

/** Sleepers at even distances, with the plates and clips that hold the rails */
export function addRailwaySleepers({ area, parts, track }: { area: Area; parts: StreetParts; track: RailwayTrack }) {
  const path = layPath({ area, points: track.points, lift: 0 })
  const random = createRandom(path.length)
  const [from, to] = track.detail
  for (const [start, end] of track.sleeperSpans) {
    const count = Math.max(Math.round((end - start) / pitch), 1)
    const points = slicePath({ path, from: start, to: end })
    let [index, walked] = [1, 0]
    for (let k = 0; k < count; k++) {
      const s = ((k + 0.5) * (end - start)) / count
      while (index < points.length - 1 && walked + points[index].distanceTo(points[index - 1]) < s) walked += points[index].distanceTo(points[index++ - 1])
      const [a, b] = [points[index - 1], points[index]]
      if (!a || !b) break
      const along = new Vector3().subVectors(b, a)
      const spot = new Spot({ parts, origin: a.clone().lerp(b, (s - walked) / along.length()), angle: Math.atan2(along.x, along.z) + (random() - 0.5) * 0.012 })
      const isNear = start + s > from && start + s < to
      const shade = Math.floor(random() * 4)
      if (track.sleepers === 'wood') spot.box({ material: 'deck', min: [-1.375, 0.04, -0.115], max: [1.375, 0.178 + random() * 0.012, 0.115], colour: timber[shade] })
      else addConcrete({ parts, spot, colour: concrete[shade] })
      if (isNear) addFastenings({ parts, spot })
    }
  }
}

function addConcrete({ parts, spot, colour }: { parts: StreetParts; spot: Spot; colour: Color }) {
  const builder = parts.at({ material: 'deck', x: spot.origin.x, z: spot.origin.z })
  for (let i = 1; i < top.length; i++) {
    const [[u0, y0], [u1, y1]] = [top[i - 1], top[i]]
    spot.quad({ material: 'deck', corners: [[u0, y0, half.top], [u1, y1, half.top], [u1, y1, -half.top], [u0, y0, -half.top]], colour })
    builder.isFine = true
    for (const side of [1, -1]) {
      const [p, q] = side > 0 ? [top[i - 1], top[i]] : [top[i], top[i - 1]]
      spot.quad({ material: 'deck', corners: [[p[0], 0.08, side * half.base], [q[0], 0.08, side * half.base], [q[0], q[1], side * half.top], [p[0], p[1], side * half.top]], colour })
    }
    builder.isFine = false
  }
}

/** Under each rail a plate, and on both sides of its foot a clip with its bolt */
function addFastenings({ parts, spot }: { parts: StreetParts; spot: Spot }) {
  const builder = parts.at({ material: 'metal', x: spot.origin.x, z: spot.origin.z })
  builder.isFine = true
  for (const middle of [-rail, rail]) for (const side of [-1, 1]) {
    const [near, far] = [middle + side * 0.05, middle + side * 0.18].sort((a, b) => a - b)
    addLid({ spot, u: [near, far], y: [0.185, 0.21], w: 0.075 })
    const bolt = middle + side * 0.115
    addLid({ spot, u: [bolt - 0.022, bolt + 0.022], y: [0.2, 0.255], w: 0.022 })
  }
  builder.isFine = false
}

/** Box without its hidden bottom */
function addLid({ spot, u: [u0, u1], y: [y0, y1], w }: { spot: Spot; u: number[]; y: number[]; w: number }) {
  const sides: [Point3, Point3, Point3, Point3][] = [
    [[u0, y1, w], [u1, y1, w], [u1, y1, -w], [u0, y1, -w]],
    [[u0, y0, w], [u1, y0, w], [u1, y1, w], [u0, y1, w]],
    [[u1, y0, -w], [u0, y0, -w], [u0, y1, -w], [u1, y1, -w]],
    [[u1, y0, w], [u1, y0, -w], [u1, y1, -w], [u1, y1, w]],
    [[u0, y0, -w], [u0, y0, w], [u0, y1, w], [u0, y1, -w]],
  ]
  for (const corners of sides) spot.quad({ material: 'metal', corners, colour: iron })
}
