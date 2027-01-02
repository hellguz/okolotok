import { Vector3 } from 'three/webgpu'
import type { Area, Building } from '../area'
import type { Layer, Layers } from '../facade-job'
import { addChimney } from './add-chimney'
import { addCrossGable } from './add-cross-gable'
import { addDormer } from './add-dormer'
import { addGableWall } from './add-gable-wall'
import { addRoofEdges } from './add-roof-edges'
import { addSkylight } from './add-skylight'
import { findLayer } from './find-layer'
import type { TownDesign } from './town-design'
import type { TownColours } from './town-job'

export interface RoofJob { area: Area; layers: Layers; building: Building; town: TownDesign; top: number; colours: TownColours; skin: Layer }

/** A slope: the way down and the start of its eaves */
interface Slope { out: [number, number]; from: number[] }

/** Roof surface with its tiles in rows from the eaves up, and everything that stands on it */
export function addTownRoof(shared: Omit<RoofJob, 'skin'>) {
  const { layers, town: { roof } } = shared
  const job: RoofJob = { ...shared, skin: findLayer({ layers, skin: roof.skin }) }
  addSurface(job)
  addRoofEdges(job)
  for (const gable of roof.gables) addGableWall({ job, gable })
  for (const feature of roof.features) {
    if (feature.kind === 'window') addSkylight({ job, feature })
    else if (feature.kind === 'cross') addCrossGable({ job, feature })
    else addDormer({ job, feature })
  }
  for (const chimney of roof.chimneys) addChimney({ job, chimney })
}

function addSurface({ layers, building: { roof }, town: { roof: { lines, start } }, top, colours, skin }: RoofJob) {
  const slopes = lines.filter(({ kind }) => kind === 'eaves').map(({ points: [ax, , az, bx, , bz] }): Slope => {
    const length = Math.hypot(bx - ax, bz - az) || 1
    return { out: [(bz - az) / length, (ax - bx) / length], from: [ax, az] }
  })
  for (let i = 0; i < roof.length; i += 9) {
    const [a, b, c] = [0, 3, 6].map((k) => new Vector3(roof[i + k], top + roof[i + k + 1], roof[i + k + 2]))
    layers[skin].triangle(a, c, b, colours.roof, layCourses({ corners: [a, c, b], slopes, foot: top + start }))
  }
}

/** u along the eaves and v up the slope in metres, the same for all triangles of one slope */
function layCourses({ corners: [a, b, c], slopes, foot }: { corners: Vector3[]; slopes: Slope[]; foot: number }) {
  const normal = new Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize()
  const lean = Math.hypot(normal.x, normal.z)
  if (lean < 0.03) return [a, b, c].flatMap(({ x, z }) => [x, z])
  const own: Slope = { out: [normal.x / lean, normal.z / lean], from: [0, 0] }
  const { out: [x, z], from: [fx, fz] } = slopes.find(({ out }) => out[0] * own.out[0] + out[1] * own.out[1] > 0.995) ?? own
  return [a, b, c].flatMap((p) => [(p.x - fx) * z - (p.z - fz) * x, (p.y - foot) / lean])
}
