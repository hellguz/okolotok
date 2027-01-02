import { BufferAttribute, BufferGeometry } from 'three/webgpu'
import type { Area, Point2 } from './area'
import type { GroundLines } from './create-ground-lines'
import { drapeOnGround, type Corner } from './drape-on-ground'
import { DrawnGround } from './drawn-ground'
import { isInside } from './is-inside'
import { planFarRoads, type FarRoad } from './plan-far-roads'

/** Longest pieces along a road up to so far from the edge of the area */
const [pieceLength, isNear] = [15, 200]
/** Metres above the ground */
const lift = 0.06
/** Metres beside the asphalt for its uneven edge */
const verge = 0.6
/** Metres that are drawn within the area, where the material hides them */
const inside = 1
/** Metres from the edge beyond which only the lines of the terrain cut the roads, away from the banks of the bridges: the ground is even enough between them */
const coarseFrom = 10
/** Metres around the banks of the bridges where all lines count */
const bankMargin = 15
/** Numbers per corner of a draped piece: place, metres across and along, and how much of the road is there */
const corner = 6

/** The roads beyond the mapped area as strips on the drawn ground. uv is metres across from the middle and along; road is half the width, the lanes (less than 0 where they run both ways), busy, and how much of the road is there: 0 at an end that runs out */
export function createFarRoads({ area, lines }: { area: Area; lines: GroundLines }) {
  const pieces: { road: FarRoad; out: number[] }[] = []
  const ground = new DrawnGround({ area, lines })
  const coarse = new DrawnGround({ area, lines: { xs: pickCoarse({ steps: lines.xs, half: area.halfX, step: area.terrain.step }), zs: pickCoarse({ steps: lines.zs, half: area.halfZ, step: area.terrain.step }) } })
  for (const road of planFarRoads(area)) {
    const out: number[] = []
    const edges = findEdges({ area, road })
    for (let i = 1; i < edges.length; i++) {
      const [[a, b], [c, d]] = [edges[i - 1], edges[i]]
      if (isBuilt({ area, x: (a[0] + d[0]) / 2, z: (a[1] + d[1]) / 2 })) continue
      const isFar = [a, b, c, d].every(([x, z]) => findBeyond({ area, x, z }) > coarseFrom && !isRisen({ area, x, z }))
      for (const corners of [[a, b, c], [b, d, c]]) drapeOnGround({ area, ground: isFar ? coarse : ground, corners, inside, out })
    }
    pieces.push({ road, out })
  }
  const count = pieces.reduce((sum, { out }) => sum + out.length / corner, 0)
  const [positions, normals, places, roads] = [3, 3, 2, 4].map((size) => new Float32Array(count * size))
  let at = 0
  for (const { road, out } of pieces) {
    for (let i = 0; i < out.length; i += corner, at++) {
      positions.set([out[i], out[i + 1] + lift, out[i + 2]], at * 3)
      normals[at * 3 + 1] = 1
      places.set([out[i + 3], out[i + 4]], at * 2)
      roads.set([road.width / 2, road.isTwoWay ? -road.lanes : road.lanes, road.busy, out[i + 5]], at * 4)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new BufferAttribute(normals, 3))
  geometry.setAttribute('uv', new BufferAttribute(places, 2))
  geometry.setAttribute('road', new BufferAttribute(roads, 4))
  return geometry
}

/** Whether a landmark brings its own asphalt here */
function isBuilt({ area: { beyond: { builtRoads = [] } }, x, z }: { area: Area; x: number; z: number }) {
  return builtRoads.some((outline) => isInside([x, z], outline))
}

/** Lines beyond the area, and within it those of the terrain, which are wider than those that it is drawn with */
function pickCoarse({ steps, half, step }: { steps: number[]; half: number; step: number }) {
  return steps.filter((at) => Math.abs(at) > half || (at + half) % step === 0)
}

/** Whether a place lies at the banks of the bridges, which reach beyond the area */
function isRisen({ area: { street: { rise } }, x, z }: { area: Area; x: number; z: number }) {
  return x > rise.x - bankMargin && x < rise.x + rise.step * rise.columns + bankMargin && z > rise.z - bankMargin && z < rise.z + rise.step * rise.rows + bankMargin
}

/** Metres beyond the edge of the area */
function findBeyond({ area, x, z }: { area: Area; x: number; z: number }) {
  return Math.max(Math.abs(x) - area.halfX, Math.abs(z) - area.halfZ)
}

/** Both edges of a road at its points: place, metres across and along, and how much of the road is there */
function findEdges({ area, road }: { area: Area; road: FarRoad }) {
  const points = dividePoints({ area, points: road.points })
  const { along: length } = points[points.length - 1]
  return points.map(({ x, z, along }, i) => {
    const [before, after] = [points[Math.max(i - 1, 0)], points[Math.min(i + 1, points.length - 1)]]
    const reach = Math.hypot(after.x - before.x, after.z - before.z) || 1
    return [-1, 1].map((side): Corner => {
      const across = side * (road.width / 2 + verge)
      return [x + ((before.z - after.z) / reach) * across, z + ((after.x - before.x) / reach) * across, across, along, findShown({ road, along, length })]
    })
  })
}

/** Points of a road with short pieces between them near the area, each with the metres to it along the road */
function dividePoints({ area, points }: { area: Area; points: Point2[] }) {
  const divided = [{ x: points[0][0], z: points[0][1], along: 0 }]
  for (const [i, [x, z]] of points.slice(1).entries()) {
    const [fromX, fromZ] = points[i]
    const { along } = divided[divided.length - 1]
    const length = Math.hypot(x - fromX, z - fromZ)
    const count = findBeyond({ area, x, z }) < isNear ? Math.ceil(length / pieceLength) : 1
    for (let k = 1; k <= count; k++) divided.push({ x: fromX + ((x - fromX) * k) / count, z: fromZ + ((z - fromZ) * k) / count, along: along + (length * k) / count })
  }
  return divided
}

function findShown({ road: { fades: [first, last] }, along, length }: { road: FarRoad; along: number; length: number }) {
  return Math.min(first ? along / first : 1, last ? (length - along) / last : 1, 1)
}
