import { type BufferGeometry, Color, IcosahedronGeometry, Matrix4, Mesh, type Object3D, Quaternion, Vector3 } from 'three/webgpu'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { CrownRing } from '../culling/crown-ring'
import { TownGroup } from '../culling/town-group'
import { createRandom } from '../geometry/create-random'
import { MeshBuilder } from '../geometry/mesh-builder'
import type { Materials } from '../materials/create-materials'
import { isCloseTree } from '../trees/pick-close-trees'
import type { Area, Beyond, FarBlock, FarHouse } from './area'
import { config } from '../config'
import place from 'place-data'
import { addGlassWalls } from './add-glass-walls'
import { buildFarHouses, createFarHouses } from './create-far-houses'
import { createFarRoads } from './create-far-roads'
import type { GroundLines } from './create-ground-lines'
import { workInTurns } from '../work-in-turns'
import { buildSkyline, buildSkylineInSteps, createSkyline } from './create-skyline'
import { groundHeight } from './ground-height'
import { isOnFarRoad } from './is-on-far-road'
import { pickTreeLine } from './pick-tree-line'

type Tree = Beyond['trees'][number]

const up = new Vector3(0, 1, 0)
const wall = new Color('#b9b2a4')
const greens = ['#7a964a', '#859f53', '#718c45', '#8ea45b'].map((c) => new Color(c))

/** Names of what remakeSkyline() finds again */
const names = { crowns: 'far crowns', skyline: 'skyline' }

/** Other places have no large city round them, see place.json */
const hasCity = place.skyline !== 'none'

/** The shapes of the backdrop that need no materials; what a place does not have is left out */
export interface BackdropShapes { roads: BufferGeometry; blocks: BufferGeometry | undefined; houses: BufferGeometry | undefined; skyline: BufferGeometry | undefined }

/** Cheap surroundings beyond the mapped area: roads, a few plain blocks, a far skyline and rounded tree crowns, without shadows; call update(sight) every frame before drawing. shapes are those that a worker has built already */
export function createBackdrop({ area, materials, shapes }: { area: Area; materials: Materials; shapes: BackdropShapes }) {
  const group = new TownGroup()
  const roads = new Mesh(shapes.roads, materials.farRoad)
  roads.renderOrder = -2
  const distant = new CrownRing({ crowns: placeCrowns(area), geometry: createCrown(1), material: materials.backdropCrown, renderOrder: -1 })
  distant.name = names.crowns
  group.addLayer(distant)
  group.add(roads)
  if (shapes.blocks) group.add(new Mesh(shapes.blocks, materials.backdrop))
  if (shapes.houses) {
    const far = createFarHouses({ area, houses: [], material: materials.farHouse, geometry: shapes.houses })
    // after the ground and roads they hide, before the crowns that stand before them
    far.renderOrder = -1.5
    group.add(far)
  }
  if (shapes.skyline) group.add(nameSkyline(createSkyline({ area, material: materials.skyline, geometry: shapes.skyline })))
  return group
}

/** Follows config.skyline after it has changed: other districts on the horizon and other clumps of trees before them, in the group that createBackdrop made. Returns what is there for the first time, which has to be prepared for the weather and compiled */
export async function remakeSkyline({ backdrop, area, materials }: { backdrop: Object3D; area: Area; materials: Materials }) {
  const [crowns, skyline] = [backdrop.getObjectByName(names.crowns), backdrop.getObjectByName(names.skyline)]
  const first: Object3D[] = []
  if (crowns instanceof CrownRing) {
    const wasEmpty = crowns.isEmpty
    crowns.show(placeCrowns(area))
    if (wasEmpty && !crowns.isEmpty) first.push(crowns)
  }
  // hundreds of houses, a few per frame
  const geometry = hasCity && config.skyline.blocks > 0 ? await workInTurns(buildSkylineInSteps(area)) : undefined
  if (skyline instanceof Mesh) {
    skyline.geometry.dispose()
    if (geometry) skyline.geometry = geometry
    else skyline.removeFromParent()
  } else if (geometry) {
    const made = nameSkyline(createSkyline({ area, material: materials.skyline, geometry }))
    backdrop.add(made)
    first.push(made)
  }
  return first
}

function nameSkyline(mesh: Mesh) {
  mesh.name = names.skyline
  return mesh
}

/** Builds them; needs neither the page nor the graphics chip */
export function buildBackdrop({ area, lines }: { area: Area; lines: GroundLines }): BackdropShapes {
  const houses = area.beyond.blocks.filter(isHouse)
  const blocks = area.beyond.blocks.filter((block) => !isHouse(block))
  return {
    roads: createFarRoads({ area, lines }),
    blocks: blocks.length > 0 || houses.length === 0 ? createBlocks({ area, blocks }) : undefined,
    houses: houses.length > 0 ? buildFarHouses({ area, houses }) : undefined,
    skyline: hasCity && config.skyline.blocks > 0 ? buildSkyline(area) : undefined,
  }
}

function isHouse(block: FarBlock | FarHouse): block is FarHouse {
  return 'cover' in block
}

function createBlocks({ area, blocks }: { area: Area; blocks: FarBlock[] }) {
  const builder = new MeshBuilder()
  for (const { height, points, rows, glass } of blocks) {
    const [x, z] = points[0]
    const ground = groundHeight({ area, x, z })
    const [low, high] = [ground - 3, ground + height]
    if (rows && glass) addGlassWalls({ builder, points, low, ground, high, rows, glass })
    points.forEach((a, i) => {
      const b = points[(i + 1) % points.length]
      if (!glass) builder.quad(new Vector3(b[0], low, b[1]), new Vector3(a[0], low, a[1]), new Vector3(a[0], high, a[1]), new Vector3(b[0], high, b[1]), [0, 0, 1, 1], wall)
      if (i > 1) builder.triangle(new Vector3(x, high, z), new Vector3(a[0], high, a[1]), new Vector3(points[i - 1][0], high, points[i - 1][1]), wall)
    })
  }
  return builder.build()
}

/** The mapped trees beyond the area and the clumps that config.skyline puts on the horizon, each with a place and a tone */
function placeCrowns(area: Area) {
  const trees: Tree[] = [...area.beyond.trees.filter((tree) => !isCloseTree({ area, tree })), ...(hasCity ? pickTreeLine() : [])].filter(([x, z, , radius]) => !isOnFarRoad({ area, x, z, spare: radius / 2 }))
  const random = createRandom(11)
  const tones = area.beyond.crowns?.map((c) => new Color(c)) ?? greens
  return trees.map(([x, z, height, radius]) => {
    const middle = new Vector3(x, groundHeight({ area, x, z }) + height * 0.54, z)
    const turn = new Quaternion().setFromAxisAngle(up, random() * Math.PI * 2)
    const matrix = new Matrix4().compose(middle, turn, new Vector3(radius * (0.85 + random() * 0.3), height * 0.48, radius))
    return { matrix, colour: tones[Math.floor(random() * tones.length)] }
  })
}

/** Rounded crown with an uneven outline */
function createCrown(detail: number) {
  const sphere = new IcosahedronGeometry(1, detail)
  sphere.deleteAttribute('uv').deleteAttribute('normal')
  const geometry = mergeVertices(sphere)
  const position = geometry.getAttribute('position')
  const corner = new Vector3()
  for (let i = 0; i < position.count; i++) {
    corner.fromBufferAttribute(position, i)
    const lumps = Math.sin(corner.x * 5 + 1) * Math.cos(corner.z * 4 + corner.y * 3) + 0.7 * Math.sin(corner.x * 9 + corner.y * 7) * Math.cos(corner.z * 10 - corner.y * 6)
    corner.multiplyScalar(1 + 0.15 * lumps)
    position.setXYZ(i, corner.x, corner.y, corner.z)
  }
  geometry.computeVertexNormals()
  return geometry
}
