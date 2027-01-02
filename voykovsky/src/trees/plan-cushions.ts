import { Vector3 } from 'three/webgpu'
import type { Cushion } from './add-cushions'
import type { Leaf } from './mesh-tree'
import type { TreeSpecies } from './tree-species'

/** Distances between cushions in leaf clusters: first a few all over the crown, then ever more between them, so that any first part of the list covers the whole tree */
const gaps = [5.2, 3.6, 2.5, 1.75, 1.05]
/** Boughs with less of the sky above them stay green */
const leastLight = 0.24
/** Share of the gap that counts from cushion to cushion upwards: boughs lie in layers */
const flat = 1.5

/** Where snow lies on the boughs of a conifer: on clusters under the open sky, spread evenly */
export function planCushions({ species, leaves }: { species: TreeSpecies; leaves: Leaf[] }): Cushion[] {
  const open = leaves.filter(({ light, random }) => light > leastLight && random <= 1)
  const taken = new Map<string, Vector3[]>()
  const cell = species.leafSize * gaps[0]
  const cushions: Cushion[] = []
  const used = new Set<Leaf>()
  for (const gap of gaps) {
    const least = species.leafSize * gap
    for (const leaf of open) {
      if (used.has(leaf) || isCrowded({ taken, cell, place: leaf.position, least })) continue
      used.add(leaf)
      const key = keyOf({ place: leaf.position, cell, step: [0, 0, 0] })
      taken.set(key, [...(taken.get(key) ?? []), leaf.position])
      cushions.push(createCushion({ leaf, species }))
    }
  }
  return cushions
}

/** Cushions follow the boughs outwards, and hang a little */
function createCushion({ leaf: { position, direction, random, light }, species }: { leaf: Leaf; species: TreeSpecies }): Cushion {
  const way = new Vector3(position.x, 0, position.z).normalize().multiplyScalar(0.7).add(new Vector3(direction.x, 0, direction.z))
  if (way.lengthSq() < 0.01) way.set(1, 0, 0)
  way.normalize()
  way.y = Math.min(Math.max(direction.y, -0.5), 0.15) - species.twigDroop * 0.15
  return { position: position.clone(), direction: way.normalize(), random, light }
}

function isCrowded({ taken, cell, place, least }: { taken: Map<string, Vector3[]>; cell: number; place: Vector3; least: number }) {
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
    const near = taken.get(keyOf({ place, cell, step: [x, y, z] }))
    if (near?.some((other) => Math.hypot(other.x - place.x, (other.y - place.y) * flat, other.z - place.z) < least)) return true
  }
  return false
}

function keyOf({ place: { x, y, z }, cell, step }: { place: Vector3; cell: number; step: number[] }) {
  return `${Math.floor(x / cell) + step[0]} ${Math.floor(y / cell) + step[1]} ${Math.floor(z / cell) + step[2]}`
}
