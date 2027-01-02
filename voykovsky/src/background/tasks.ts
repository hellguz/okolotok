import { findOccluders } from '../culling/find-occluders'
import { occluderMargin } from '../culling/occluder-margin'
import { createTown } from '../culling/town'
import type { Area } from '../world/area'
import type { VehicleBody } from '../geometry/vehicle-body'
import { drawPackedLeaves } from '../materials/draw-packed-leaves'
import { packScan } from '../materials/pack-scan'
import { paintVehicle } from '../materials/paint-vehicle'
import { buildLamps } from '../rendering/build-lamps'
import { createCloudNoise } from '../rendering/create-cloud-noise'
import { createSkyTable } from '../rendering/create-sky-table'
import { packAstcBlocks } from '../textures/pack-astc-blocks'
import { packCoverage } from '../textures/pack-coverage'
import { packMask } from '../textures/pack-mask'
import { packSheet } from '../textures/pack-sheet'
import { packing, type Blocks } from '../textures/packing'
import { planTrams } from '../trams/moves/plan-trams'
import type { Foliage } from '../trees/find-foliage'
import { generateBareTree } from '../trees/generate-bare-tree'
import { generateTree } from '../trees/generate-tree'
import { treeSpecies } from '../trees/tree-species'
import { packCoverTile } from '../weather/pack-cover-tile'
import { unpackWaterMap } from '../weather/unpack-water-map'

/** Long calculations that need neither the page nor the graphics chip */
export const tasks = {
  tree: ({ name, ...tree }: { name: string; height: number; seed: number; fitsCards?: boolean; hasClose?: boolean }) => generateTree({ species: treeSpecies[name], ...tree }),
  bareTree: ({ name, height, seed, hasFineTwigs }: { name: string; height: number; seed: number; hasFineTwigs: boolean }) => generateBareTree({ species: treeSpecies[name], height, seed, hasFineTwigs }),
  leafPicture: ({ name, ...picture }: { name: string; kind: 'spray' | 'clump'; foliage: Foliage }) => drawPackedLeaves({ species: treeSpecies[name], ...picture }),
  leafBlocks: packAstcBlocks,
  lamps: buildLamps,
  occluders: (area: Area) => findOccluders({ town: createTown(area), margin: occluderMargin }),
  cloudNoise: () => createCloudNoise(),
  clearSkies: () => createSkyTable(),
  coverTile: packCoverTile,
  waterMap: (files: { ground: ArrayBuffer; flow: ArrayBuffer; course: ArrayBuffer }) => unpackWaterMap(files),
  trams: (input: Parameters<typeof planTrams>[0]) => planTrams(input),
  vehicles: (input: { bodies: VehicleBody[]; isHalf: boolean }) => paintVehicles(input),
  sheet: packSheet,
  coverage: packCoverage,
  scan: packScan,
  mask: packMask,
}

export type Tasks = typeof tasks

/** One after the other, because each needs much memory for a moment. Packed at once, as the chip takes seconds to say which blocks it reads: until then as the blocks that nearly all chips of computers read, or of phones, which are the devices that want half the size; for a chip that reads others, or none, the vehicles painted before its answer are painted again, since keeping the pixels of all of them meanwhile would take hundreds of megabytes */
async function paintVehicles({ bodies, isHalf }: { bodies: VehicleBody[]; isHalf: boolean }) {
  const likely: Blocks = isHalf ? { colour: 'astc', numbers: 'eac' } : { colour: 'bc', numbers: 'bc' }
  const sheets: ReturnType<typeof paintVehicle>[] = []
  for (const body of bodies) {
    // a turn in which the answer can arrive
    const answer = await Promise.race([packing, new Promise<undefined>((resolve) => setTimeout(resolve))])
    sheets.push(paintVehicle({ body, blocks: answer ?? likely, isHalf }))
  }
  const blocks = await packing
  return sheets.map((sheet, i) => (sheet.blocks.colour === blocks.colour && sheet.blocks.numbers === blocks.numbers ? sheet : paintVehicle({ body: bodies[i], blocks, isHalf })))
}
