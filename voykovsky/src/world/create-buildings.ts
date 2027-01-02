import { Color, Group, Vector3, type Material } from 'three/webgpu'
import { config } from '../config'
import type { Sight } from '../culling/sight'
import { PagedMesh } from '../culling/paged-mesh'
import { TownMesh, usualShadows, type ShadowLayers } from '../culling/town-mesh'
import type { TownShape } from '../culling/town-shape'
import type { Environment } from '../environment/environment'
import { Face } from '../geometry/face'
import type { Materials } from '../materials/create-materials'
import { createSignMaterial } from '../materials/create-sign-material'
import type { WallSign } from '../signs/sign-data'
import type { Area } from './area'
import { buildHouses, type HouseShapes } from './build-houses'
import { createHouseShadows } from './create-house-shadows'
import { HousePages } from './house-pages'
import type { CookedHouses } from './house-tiles'
import type { Entrance, Layer } from './facade-job'
import type { Mansard, MeasuredFront } from './measured-front'
import { shadowless } from './shadowless-layers'
import type { SignWall } from './sign-wall'
import type { Traces } from './traces'

/** The details of walls only throw shadows around the walker, see create-house-shadows.ts */
const closeShadows: ShadowLayers = { near: [4], far: [] }

/** The houses of buildHouses with their materials; shapes are those that a worker has built already, without them they are built here. pages are light houses from the build with the worker that builds the full ones around the visitor */
export function createBuildings({ area, signs, fronts, mansards, materials, traces, environment, pages, shapes = pages?.cooked.shapes ?? buildHouses({ area, signs, fronts, mansards }) }: { area: Area; signs: WallSign[]; fronts: MeasuredFront[]; mansards: Mansard[]; materials: Materials; traces: Traces; environment: Environment; pages?: { cooked: CookedHouses; worker: Worker }; shapes?: HouseShapes }) {
  const group = new Buildings(environment)
  traces.take(shapes.traces)
  group.entrances.push(...shapes.entrances.map(reviveEntrance))
  for (const [key, wall] of shapes.signWalls) group.signWalls.set(key, reviveSignWall(wall))
  const { labels, letters, fixed } = shapes.labels
  const { material: sign } = createSignMaterial({ labels, letters, fixed: new Map(fixed), environment })
  const all = { ...materials, sign }
  for (const { name, shape } of shapes.layers) {
    const material = all[name]
    if (!material) throw new Error(`The list surfaces in place.json lacks ${name}`)
    group.addLayer({ name, material, shape, isLight: pages?.cooked.paged.includes(name) })
  }
  if (pages) group.addPages({ ...pages, materials: all })
  if (shapes.shadows) group.add(createHouseShadows(shapes.shadows))
  return group
}

/** Call update(sight) every frame before drawing */
class Buildings extends Group {
  /** Lamps above all doors, for the light they add to their yards */
  readonly entrances: Entrance[] = []
  /** Where signs fit on the walls that have some, by building, part and edge */
  readonly signWalls = new Map<string, SignWall>()
  private readonly layerMeshes: TownMesh[] = []

  /** Full houses around the visitor, where the layers are light ones */
  pages: HousePages | undefined

  constructor(private readonly environment: Environment) {
    super()
  }

  /** Light layers throw no shadows, as they would fall onto the full houses */
  addLayer({ name, material, shape, isLight = false }: { name: Layer; material: Material; shape: TownShape; isLight?: boolean }) {
    const mesh = new TownMesh({ name, material, shape, shadows: isLight || shadowless.has(name) ? undefined : config.houseShadows.isClosed ? closeShadows : usualShadows })
    this.layerMeshes.push(mesh)
    this.add(mesh)
  }

  addPages({ cooked, worker, materials }: { cooked: CookedHouses; worker: Worker; materials: Record<string, Material> }) {
    this.pages = new HousePages({ cooked, worker, materials, light: this.layerMeshes })
    this.layerMeshes.push(...this.pages.meshes)
    if (this.pages.meshes.length > 0) this.add(...this.pages.meshes)
  }

  /** Brings the tops of light houses, which snow needs; whole ones have them already */
  async loadTops() {
    if (!this.pages) return
    const tops = await this.pages.loadTops()
    for (const mesh of this.layerMeshes) if (!(mesh instanceof PagedMesh) && tops[mesh.name]) mesh.tops = tops[mesh.name]
  }

  update(sight: Sight) {
    const isDark = this.environment.uniforms.lamps.value > 0.001
    for (const mesh of this.layerMeshes) {
      mesh.visible = mesh.name !== 'lightPool' || isDark
      if (mesh.visible) mesh.update(sight)
    }
  }
}

/** What comes back from a worker has its numbers but is no colour, point or face any more */
function reviveEntrance({ colour, canopy, ...entrance }: Entrance): Entrance {
  return { ...entrance, colour: new Color(colour.r, colour.g, colour.b), canopy: canopy?.map(copyPoint) }
}

function reviveSignWall({ face: { origin, right, out, length }, bandColour, ...wall }: SignWall): SignWall {
  return { ...wall, face: new Face({ from: copyPoint(origin), known: { right: copyPoint(right), out: copyPoint(out), length } }), bandColour: bandColour && new Color(bandColour.r, bandColour.g, bandColour.b) }
}

function copyPoint({ x, y, z }: Vector3) {
  return new Vector3(x, y, z)
}
