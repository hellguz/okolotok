import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshBasicNodeMaterial, NoBlending, NodeMaterial, OrthographicCamera, QuadMesh, Scene, type Object3D, type WebGPURenderer } from 'three/webgpu'
import { float, Fn, ivec2, min, positionWorld, screenCoordinate, select, textureLoad, vec4 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { siteFiles } from '../storage/site-files'
import { colourFormats } from '../textures/block-formats'
import { releasePixels } from '../textures/release-pixels'
import type { Area, Point2 } from '../world/area'
import type { Entrance } from '../world/facade-job'
import { PagedMesh } from '../culling/paged-mesh'
import { TownMesh } from '../culling/town-mesh'
import { groundHeight } from '../world/ground-height'
import type { CoverJobs } from './cover-jobs'
import { coverParts } from './cover-parts'
import { createCanopyCovers } from './create-canopy-covers'
import { createWayRibbons, type CarWay } from './create-way-ribbons'
import { joinCoverLayers } from './join-cover-layers'
import { coverLayers } from '../litter/litter-map-layout'
import { shelterBase, shelterReach, shelterSize } from './shelter-size'
import { tileSize } from './tile-size'

/** Metres above the ground at which cars keep snow and rain off: above their bonnets, or those would stay bare */
const carHeight = 1.2
const above = 200
/** Metres from which an edge belongs to a house: wind blows snow and rain under its eaves onto the sills */
const house = 5

/** Looks down on the area once, when the first snow or rain falls, and notes the highest thing at every spot; what lies clearly below that stays bare and dry */
export class ShelterMap {
  private renderer: WebGPURenderer
  private environment: Environment
  private jobs: CoverJobs
  private roots: Object3D[]
  private cars: Mesh
  private entrances: Entrance[]
  private isDone = false
  private hasTiles = false
  /** Resolves once the ways of cars are drawn and the tiles painted, as far as they were asked for */
  isReady: Promise<void> = Promise.resolve()

  constructor({ renderer, environment, jobs, area, roots, footprints, entrances }: { renderer: WebGPURenderer; environment: Environment; jobs: CoverJobs; area: Area; roots: Object3D[]; footprints: Point2[][]; entrances: Entrance[] }) {
    this.renderer = renderer
    this.environment = environment
    this.jobs = jobs
    this.roots = roots
    this.entrances = entrances
    this.cars = createCarRoofs({ area, footprints })
    environment.cover.half.value.set(area.halfX, area.halfZ)
  }

  /** Call every frame while snow, rain or fallen leaves need their pictures */
  prepareTiles() {
    if (this.hasTiles) return
    this.hasTiles = true
    this.isReady = this.paintTiles()
  }

  /** Call every frame while snow or rain needs it */
  prepare() {
    if (this.isDone) return
    this.isDone = true
    this.prepareTiles()
    const { roofs, shelter } = this.environment.cover
    for (const map of [roofs, shelter]) map.setSize(shelterSize, shelterSize)
    const { renderer } = this
    const before = { target: renderer.getRenderTarget(), colour: renderer.getClearColor(new Color()), alpha: renderer.getClearAlpha() }
    renderer.setClearColor('#000000', 0)
    renderer.setRenderTarget(roofs)
    renderer.render(this.createStage(), createCamera())
    renderer.setRenderTarget(shelter)
    const quad = createShrinker(roofs.texture)
    quad.render(renderer)
    // read this once only
    roofs.dispose()
    if (this.entrances.some(({ canopy }) => canopy)) this.drawOver(createCanopyCovers(this.entrances))
    renderer.setRenderTarget(before.target)
    renderer.setClearColor(before.colour, before.alpha)
    const painted = this.isReady
    this.isReady = Promise.all([painted, this.addWays(), ...(config.weather.hasWetness ? [this.addWater()] : [])]).then(() => undefined)
  }

  private async paintTiles() {
    const { tile } = this.environment.cover
    const painted = await this.jobs.paintTiles()
    this.jobs.release('tiles')
    const levels = painted.every(({ isPacked }) => isPacked) ? joinCoverLayers(painted) : undefined
    // the parts fill all layers
    const data = levels ? levels[0].data : new Uint8Array(tileSize * tileSize * 4 * coverLayers)
    if (!levels) for (const { part, pixels } of painted) data.set(pixels, coverParts[part][0] * tileSize * tileSize * 4)
    // the chip gets a new picture of the full size in place of the blank one
    tile.dispose()
    tile.image = { data, width: tileSize, height: tileSize, depth: coverLayers }
    // three.js tells layers of blocks from layers of plain pixels by these marks alone
    if (levels) Object.assign(tile, { isDataArrayTexture: false, isArrayTexture: false, isCompressedTexture: true, isCompressedArrayTexture: true, format: colourFormats.astc, mipmaps: levels, generateMipmaps: false })
    releasePixels(tile)
    tile.needsUpdate = true
  }

  private async addWater() {
    const { water } = this.environment.cover
    water.value.array.set(await this.jobs.unpackWater())
    this.jobs.release('water')
    water.value.needsUpdate = true
  }

  /** Notes where wheels run; loaded only now, because dry streets do not need it */
  private async addWays() {
    const response = await siteFiles.load('data/car-ways.json')
    if (!response.ok) throw new Error('car-ways.json is missing')
    const ways: CarWay[] = await response.json()
    this.drawOver(createWayRibbons(ways))
  }

  /** Adds something to the finished map and leaves the rest as it is */
  private drawOver(mesh: Mesh) {
    const { renderer } = this
    const before = { target: renderer.getRenderTarget(), clears: renderer.autoClear }
    const stage = new Scene()
    stage.add(mesh)
    renderer.autoClear = false
    renderer.setRenderTarget(this.environment.cover.shelter)
    renderer.render(stage, createCamera())
    renderer.setRenderTarget(before.target)
    renderer.autoClear = before.clears
  }

  private createStage() {
    const stage = new Scene()
    const material = new MeshBasicNodeMaterial({ side: DoubleSide, blending: NoBlending })
    material.fragmentNode = vec4(positionWorld.y.add(shelterBase), 0, 0, 1)
    stage.overrideMaterial = material
    // borrowed without changing their parent, so the real scene keeps them
    stage.children = [...this.roots.flatMap(findWhole), this.cars]
    return stage
  }
}

/** Things below an object; the town draws only what the walker can see, so its shapes are taken whole here. Pages repeat what the whole houses show */
function findWhole(object: Object3D): Object3D[] {
  if (object instanceof PagedMesh) return []
  if (object instanceof TownMesh) return [createWhole(object)]
  return object instanceof Group ? object.children.flatMap(findWhole) : [object]
}

function createWhole(town: TownMesh) {
  const drawn = town.children[0]
  if (!(drawn instanceof Mesh)) throw new Error(`${town.name} has nothing to draw`)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', drawn.geometry.getAttribute('position'))
  geometry.setIndex(drawn.geometry.getIndex())
  // three.js would measure the corners, which the page may have let go of by now
  geometry.boundingSphere = drawn.geometry.boundingSphere
  const mesh = new Mesh(geometry, drawn.material)
  mesh.frustumCulled = false
  return mesh
}

function createCamera() {
  const camera = new OrthographicCamera(-shelterReach, shelterReach, shelterReach, -shelterReach, 1, above * 2)
  camera.position.set(0, above, 0)
  camera.up.set(0, 0, -1)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  return camera
}

/** The lowest of each pixel and its neighbours, so that sills, plinths and bonnets at the foot of something high still lie open; under a wide cornice one pixel too few leaves wedges without snow */
function createShrinker(roofs: Parameters<typeof textureLoad>[0]) {
  const material = new NodeMaterial()
  material.blending = NoBlending
  const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]]
  const wide = [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, 2], [2, -2], [-2, -2], [3, 0], [-3, 0], [0, 3], [0, -3], [3, 3], [-3, 3], [3, -3], [-3, -3], [4, 0], [-4, 0], [0, 4], [0, -4]]
  material.fragmentNode = Fn(() => {
    const at = ivec2(screenCoordinate.xy).toVar()
    const lowest = float(textureLoad(roofs, at).r).toVar()
    for (const [x, y] of steps) lowest.assign(min(lowest, textureLoad(roofs, at.add(ivec2(x, y))).r))
    const foot = lowest.toVar()
    for (const [x, y] of wide) foot.assign(min(foot, textureLoad(roofs, at.add(ivec2(x, y))).r))
    return vec4(select(lowest.sub(foot).greaterThan(house), foot, lowest), 0, 0, 0)
  })()
  return new QuadMesh(material)
}

function createCarRoofs({ area, footprints }: { area: Area; footprints: Point2[][] }) {
  const corners = footprints.flatMap((points) => points.flatMap(([x, z]) => [x, groundHeight({ area, x, z }) + carHeight, z]))
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3))
  geometry.setIndex(footprints.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k)))
  const mesh = new Mesh(geometry)
  mesh.frustumCulled = false
  return mesh
}
