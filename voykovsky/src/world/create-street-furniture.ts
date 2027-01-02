import { InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry, type Material } from 'three/webgpu'
import type { Environment } from '../environment/environment'
import type { Materials } from '../materials/create-materials'
import { createAdvertMaterial } from '../materials/create-advert-material'
import { createBillMaterial } from '../materials/create-bill-material'
import { createBronzeMaterial } from '../materials/create-bronze-material'
import { createCableMaterial } from '../materials/create-cable-material'
import { createRailMaterial } from '../materials/create-rail-material'
import { createRoadSignMaterial } from '../materials/create-road-sign-material'
import { TownMesh, usualShadows } from '../culling/town-mesh'
import { BronzeBuilder } from '../monuments/bronze-builder'
import type { PoetsModel } from '../monuments/poets-model'
import type { Area, LampKind, StreetObjectKind } from './area'
import { floorHeight } from './floor-height'
import { createBenchGeometry } from './street/create-bench-geometry'
import { createLampGeometry } from './street/create-lamp-geometry'
import { buildStreetParts } from './build-street-parts'
import { createStreetMeshes, type StreetShape } from './street/street-parts'

const up = new Vector3(0, 1, 0)
const plainScale = new Vector3(1, 1, 1)
const lampKinds: LampKind[] = ['triple', 'double', 'twin', 'single', 'bell', 'bent', 'slim']
const lanternKinds: LampKind[] = ['historic', 'historic-wall', 'iron-bells', 'iron-pair']
const withBills = new Set<StreetObjectKind>(['litfass-column', 'menu-board'])

/** Everything that stands along the streets: bridges, metro entrances, stops, fences, lamps, benches, signs and tram rails; poets is the bronze from loadPoets, for places that have the monument. shapes are the merged parts that a worker has built already, without them they are built here */
export function createStreetFurniture({ area, materials, environment, poets, shapes = buildStreetParts({ area }) }: { area: Area; materials: Materials; environment: Environment; poets?: PoetsModel; shapes?: StreetShape[] }) {
  const group = createStreetMeshes({ shapes, materials: { ...materials, advert: createAdvertMaterial(), cable: createCableMaterial({ environment }), rail: createRailMaterial(), roadSign: createRoadSignMaterial(), bill: area.street.objects.some(([kind]) => withBills.has(kind)) ? createBillMaterial() : materials.metal } })
  if (poets) group.addLayer(createBronze({ area, poets, environment }))
  for (const kind of [...lampKinds, ...lanternKinds.filter((own) => area.lamps.some((lamp) => lamp[3] === own))]) group.add(createLamps({ area, kind, material: materials.lamp }))
  group.add(createInstances({ geometry: createBenchGeometry(), material: materials.metal, matrices: area.benches.map(([x, z, angle]) => place({ area, x, z, angle })) }))
  return group
}

/** The statue has a fine and a coarse version, so it is a layer of its own */
function createBronze({ area, poets, environment }: { area: Area; poets: PoetsModel; environment: Environment }) {
  const builder = new BronzeBuilder(poets)
  for (const [kind, x, z, angle] of area.street.objects) if (kind === 'poets') builder.add({ foot: footOf({ area, x, z }), angle })
  return new TownMesh({ name: 'bronze', builder, material: createBronzeMaterial({ ...poets, environment }), shadows: usualShadows, hasFar: true })
}

function footOf({ area, x, z }: { area: Area; x: number; z: number }) {
  return new Vector3(x, floorHeight({ area, x, z }), z)
}

function place({ area, x, z, angle }: { area: Area; x: number; z: number; angle: number }) {
  return new Matrix4().compose(footOf({ area, x, z }), new Quaternion().setFromAxisAngle(up, angle), plainScale)
}

/** The colour of their light is filled in later, see rendering/colour-lamps.ts */
function createLamps({ area, kind, material }: { area: Area; kind: LampKind; material: Material }) {
  const matrices = area.lamps.filter((lamp) => lamp[3] === kind).map(([x, z, angle]) => place({ area, x, z, angle }))
  const geometry = createLampGeometry(kind)
  geometry.setAttribute('lampColour', new InstancedBufferAttribute(new Float32Array(matrices.length * 3), 3))
  const mesh = createInstances({ geometry, material, matrices })
  mesh.name = `lamp ${kind}`
  return mesh
}

function createInstances({ geometry, material, matrices }: { geometry: BufferGeometry; material: Material; matrices: Matrix4[] }) {
  const mesh = new InstancedMesh(geometry, material, matrices.length)
  matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  return mesh
}
