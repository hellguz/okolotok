import type { Material } from 'three/webgpu'
import { TownGroup } from '../../culling/town-group'
import { TownMesh, usualShadows } from '../../culling/town-mesh'
import { createTownShape, type TownShape } from '../../culling/town-shape'
import { MeshBuilder } from '../../geometry/mesh-builder'
import type { PlaceSurface } from '../../materials/place-surfaces'

/** Names of the materials that objects along the street are made of */
export type StreetMaterial = 'metal' | 'plaster' | 'stone' | 'plinth' | 'brick' | 'roofMetal' | 'glass' | 'paint' | 'deck' | 'platformPaving' | 'paintedPlaster' | 'waveTile' | 'gravel' | 'rail' | 'clearGlass' | 'darkGlass' | 'wire' | 'cable' | 'hedge' | 'sign' | 'roadSign' | 'advert' | 'iron' | 'glow' | 'pool' | 'jet' | 'cassette' | 'bill' | 'parasol' | PlaceSurface

/** Everything of one material along the streets */
export interface StreetShape { name: StreetMaterial; shape: TownShape }

/** Too thin or too clear for a shadow that anyone would miss */
const shadowless = new Set<StreetMaterial>(['paint', 'rail', 'clearGlass', 'wire', 'cable', 'sign', 'roadSign', 'advert', 'iron', 'glow', 'pool', 'jet', 'bill'])

/** Pictures lie so close to their boards that from afar both have the same depth, and then the one drawn last is seen */
const pictures = new Set<StreetMaterial>(['sign', 'roadSign', 'advert', 'bill'])

/** Collects the geometry of all street objects, merged per material */
export class StreetParts {
  private builders = new Map<StreetMaterial, MeshBuilder>()

  at({ material }: { material: StreetMaterial; x: number; z: number }) {
    const builder = this.builders.get(material) ?? new MeshBuilder()
    this.builders.set(material, builder)
    return builder
  }

  /** What was collected, sorted by map squares and packed */
  sort(): StreetShape[] {
    return [...this.builders].flatMap(([name, builder]) => (builder.isEmpty ? [] : [{ name, shape: createTownShape({ builder }) }]))
  }
}

/** The shapes of StreetParts with their materials; call update(sight) every frame before drawing */
export function createStreetMeshes({ shapes, materials }: { shapes: StreetShape[]; materials: Record<Exclude<StreetMaterial, PlaceSurface>, Material> & Partial<Record<PlaceSurface, Material>> }) {
  const group = new TownGroup()
  for (const { name, shape } of shapes) {
    const material = materials[name]
    if (!material) throw new Error(`The list surfaces in place.json lacks ${name}`)
    group.addLayer(new TownMesh({ name, shape, material, renderOrder: pictures.has(name) ? 1 : 0, shadows: shadowless.has(name) ? undefined : usualShadows }))
  }
  return group
}
