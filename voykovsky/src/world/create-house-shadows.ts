import { BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicNodeMaterial, Sphere, Vector3 } from 'three/webgpu'
import { dropSentCopies } from '../culling/drop-sent-copies'
import type { MapCell } from '../culling/sort-into-cells'
import type { HouseShadowPlan, ShadowSquares } from './plan-house-shadows'

/** Shadow layers of src/rendering/cached-shadow-node.ts; the close one also has every detail, see create-buildings.ts */
const layers = { close: 4, middle: 5, areaShadow: 3 }

/** Shadows of all houses: closed bodies, and for the distance what stands out from the walls, in one draw per square instead of one per material; see planHouseShadows */
export function createHouseShadows({ close, far }: HouseShadowPlan) {
  const group = new Group()
  group.name = 'house shadows'
  const material = new MeshBasicNodeMaterial()
  addSquares({ group, material, on: [layers.close], squares: close })
  addSquares({ group, material, on: [layers.middle, layers.areaShadow], squares: far })
  return group
}

/** One mesh per square, all with the same corners; each draws its own part of one index */
function addSquares({ group, material, squares: { positions, index, cells }, on }: { group: Group; material: MeshBasicNodeMaterial; squares: ShadowSquares; on: number[] }) {
  const position = new BufferAttribute(positions, 3)
  const shared = new BufferAttribute(index, 1)
  // only the graphics chip reads them, so the page lets go of its copies once a square was drawn
  const held = { copies: [position, shared] }
  for (const cell of cells) {
    const square = createSquare({ material, position, shared, cell, on })
    square.onAfterRender = (renderer) => dropCopies({ renderer, held })
    group.add(square)
  }
}

function dropCopies({ renderer, held }: { renderer: object; held: { copies: BufferAttribute[] } }) {
  if (held.copies.length > 0) held.copies = dropSentCopies({ renderer, copies: held.copies })
}

function createSquare({ material, position, shared, cell, on }: { material: MeshBasicNodeMaterial; position: BufferAttribute; shared: BufferAttribute; cell: MapCell; on: number[] }) {
  const geometry = new BufferGeometry().setAttribute('position', position).setIndex(shared)
  geometry.setDrawRange(cell.nearStart, cell.nearEnd - cell.nearStart)
  const { west, east, bottom, top, north, south } = cell
  geometry.boundingSphere = new Sphere(new Vector3((west + east) / 2, (bottom + top) / 2, (north + south) / 2), Math.hypot(east - west, top - bottom, south - north) / 2)
  const mesh = new Mesh(geometry, material)
  mesh.castShadow = true
  mesh.layers.disableAll()
  for (const layer of on) mesh.layers.enable(layer)
  return mesh
}
