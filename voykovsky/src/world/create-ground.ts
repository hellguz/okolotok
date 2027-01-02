import { Mesh } from 'three/webgpu'
import { TownGroup } from '../culling/town-group'
import { TownMesh } from '../culling/town-mesh'
import { config } from '../config'
import type { Materials } from '../materials/create-materials'
import type { Area } from './area'
import { buildGround, type GroundShapes } from './build-ground'
import { createBackdrop } from './create-backdrop'
import { createSportsGrounds } from './create-sports-grounds'
import { fromPlainGeometry } from './plain-geometry'

/** Order that comes after walls, cars, trunks and leaves, and before the sky */
const afterSolids = 10
/** Kerbs are too low for a shadow on the map of the whole area */
const kerbShadows = { near: [1], far: [] }

/** The ground of buildGround with its materials; call update(sight) every frame before drawing. shapes are those that a worker has built already, without them they are built here */
export function createGround({ area, materials, shapes = buildGround({ area }) }: { area: Area; materials: Materials; shapes?: GroundShapes }) {
  const group = new TownGroup()
  const surroundings = new Mesh(fromPlainGeometry(shapes.surroundings), materials.backdropGround)
  surroundings.name = 'surroundings'
  const { roads, blocks, houses, skyline } = shapes.backdrop
  const backdrop = createBackdrop({ area, materials, shapes: { roads: fromPlainGeometry(roads), blocks: blocks && fromPlainGeometry(blocks), houses: houses && fromPlainGeometry(houses), skyline: skyline && fromPlainGeometry(skyline) } })
  backdrop.name = 'backdrop'
  // see-through surfaces are drawn in this order: ground, roads, trees
  surroundings.renderOrder = -3
  const layers = {
    terrain: { material: materials.ground, renderOrder: config.picture.hasGroundLast ? afterSolids : 0, shadows: undefined },
    kerbs: { material: materials.curb, renderOrder: 0, shadows: kerbShadows },
    paintedKerbs: { material: materials.paintedCurb, renderOrder: 0, shadows: kerbShadows },
    verges: { material: materials.ground, renderOrder: 0, shadows: undefined },
    marks: { material: materials.paint, renderOrder: 0, shadows: undefined },
  }
  for (const { name, shape } of shapes.layers) group.addLayer(new TownMesh({ name, shape, ...layers[name] }))
  group.add(surroundings, createSportsGrounds({ area, material: materials.court, geometry: fromPlainGeometry(shapes.sports) }))
  group.addLayer(backdrop)
  return group
}
