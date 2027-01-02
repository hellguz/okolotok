import { Color, Vector3 } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import { scatter } from '../scatter'
import type { PatchDetail } from './wall-detail'

const raggedStep = 0.018
/** Lift of the bare ground above its broken rim, which lies on the wall */
const lift = 0.0015
const rimWidth = 0.006
const crumbs = 9

/** Flat spot with a given outline, for dark openings and paint or plaster that has come off in a ragged shape with small spots around it */
export function addPatch({ job, item: { outline: corners, ragged = 0, rim, colour, layer = 'plaster' } }: { job: FacadeJob; item: PatchDetail }) {
  const spots = corners.map((corner) => new Vector3(...corner))
  const paint = new Color(colour)
  const builder = job.layers[layer]
  const { face, traces, soiling } = job
  if (!ragged) return addFan({ builder, face, outline: spots, paint })
  const outline = tear({ corners: spots, ragged })
  const middle = findMiddle(outline)
  const out = findNormal(spots)
  if (rim) addFan({ builder, face, outline: outline.map((spot) => spot.clone().add(spot.clone().sub(middle).setLength(rimWidth))), paint: new Color(rim) })
  addFan({ builder, face, outline: outline.map((spot) => spot.clone().addScaledVector(out, rim ? lift : 0)), paint })
  for (let i = 0; i < crumbs; i++) addCrumb({ builder, face, outline: spots, middle, seed: i + middle.y, paint })
  // rain spreads the crumbs below it
  const [low, high] = [Math.min(...spots.map(({ y }) => y)), Math.max(...spots.map(({ y }) => y))]
  traces.addStain({ a: face.point(middle.x, low, middle.z), b: face.point(middle.x, high, middle.z), up: 0.12, down: 0.35, side: 0.22, strength: 0.5 * soiling, right: face.right })
}

function addFan({ builder, face, outline, paint }: { builder: FacadeJob['layers']['plaster']; face: FacadeJob['face']; outline: Vector3[]; paint: Color }) {
  const middle = findMiddle(outline)
  outline.forEach((spot, i) => {
    const next = outline[(i + 1) % outline.length]
    const [a, b, c] = [middle, spot, next].map(({ x, y, z }) => face.point(x, y, z))
    builder.triangle(a, b, c, paint, [middle.x + middle.z, middle.y, spot.x + spot.z, spot.y, next.x + next.z, next.y])
  })
}

/** Small spot beside the outline, away from its last side */
function addCrumb({ builder, face, outline, middle, seed, paint }: { builder: FacadeJob['layers']['plaster']; face: FacadeJob['face']; outline: Vector3[]; middle: Vector3; seed: number; paint: Color }) {
  const side = 1 + Math.floor(scatter(seed, 1) * (outline.length - 3))
  const at = outline[side].clone().lerp(outline[side + 1], scatter(seed, 2))
  const spot = at.clone().add(at.clone().sub(middle).multiplyScalar(0.1 + 0.3 * scatter(seed, 3)))
  // edges of the wall are often edges of the patch too
  spot.y = Math.min(spot.y, Math.max(...outline.map(({ y }) => y)) - 0.02)
  const size = 0.005 + 0.012 * scatter(seed, 4) ** 2
  const along = outline[1].clone().sub(outline[0]).normalize()
  const across = findNormal(outline).cross(along)
  addFan({ builder, face, paint, outline: Array.from({ length: 6 }, (_, k) => spot.clone().addScaledVector(along, Math.cos((k / 6) * Math.PI * 2) * size * (0.6 + scatter(seed, k + 5))).addScaledVector(across, Math.sin((k / 6) * Math.PI * 2) * size * (0.6 + scatter(seed, k + 15)))) })
}

function findNormal(outline: Vector3[]) {
  const middle = findMiddle(outline)
  return outline.reduce((sum, spot, i) => sum.add(spot.clone().sub(middle).cross(outline[(i + 1) % outline.length].clone().sub(middle))), new Vector3()).normalize()
}

function findMiddle(spots: Vector3[]) {
  return spots.reduce((sum, spot) => sum.add(spot), new Vector3()).divideScalar(spots.length)
}

/** Moves the points of the outline to and from the middle in large bays and small teeth; the edge from the last corner to the first stays straight, where a patch goes on round a corner */
function tear({ corners, ragged }: { corners: Vector3[]; ragged: number }) {
  const middle = findMiddle(corners)
  const outline = corners.flatMap((corner, i) => {
    const next = corners[(i + 1) % corners.length]
    if (i === corners.length - 1) return [corner]
    const count = Math.max(Math.round(corner.distanceTo(next) / raggedStep), 1)
    return Array.from({ length: count }, (_, k) => corner.clone().lerp(next, k / count))
  })
  return outline.map((spot, k) => {
    if (k === 0 || k === outline.length - 1) return spot
    const seed = corners[0].y
    const [bay, share] = [Math.floor(k / 4), (k % 4) / 4]
    const wide = scatter(bay, seed) * (1 - share) + scatter(bay + 1, seed) * share
    return spot.lerp(middle, ragged * (wide * 0.75 + scatter(k, seed + 1) * 0.35))
  })
}
