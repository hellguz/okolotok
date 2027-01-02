import type { MeshStandardNodeMaterial } from 'three/webgpu'
import place from 'place-data'
import type { Environment } from '../environment/environment'
import type { Stains } from './create-stains'
import { createWallMaterial, type WallLook } from './create-wall-material'
import type { TextureSet } from './load-textures'

interface Surface extends WallLook {
  /** Its pictures are public/textures/<file>-color, -normal and -rough */
  file: string
  /** Rain and snow lie on it: roofs, steps and edges */
  isOutside?: boolean
}

/** Surfaces that single places add to the shared ones, see scripts/wall_textures.py; whitened by snow and wet by rain where they are outside */
const surfaces = {
  plainTile: { file: 'plain-tile', size: [2.88, 2.4], contrast: 1, hues: 'ratio', saturation: 0.55, isOutside: true },
  clayTile: { file: 'clay-tile', size: [2.4, 2.664], contrast: 1, hues: 'ratio', saturation: 0.55, isOutside: true },
  slate: { file: 'slate', size: [3, 3], contrast: 1, hues: 'ratio', isOutside: true },
  limePlaster: { file: 'lime-plaster', size: [3, 3], contrast: 1, hues: 'ratio', wear: { strength: 0.8 } },
  sandstone: { file: 'sandstone', size: [3.2, 2.4], contrast: 0.9, hues: 'ratio', isOutside: true, wear: { strength: 1 } },
  /** Sawn sandstone of one quarry: blocks that hardly differ, fine joints */
  smoothStone: { file: 'sandstone', size: [3.2, 2.4], contrast: 0.2, hues: 'ratio', relief: 0.35, isOutside: true, wear: { strength: 0.6 } },
  travertine: { file: 'travertine', size: [3.2, 2.5], contrast: 0.9, hues: 'ratio', isOutside: true, wear: { strength: 0.7 } },
  timber: { file: 'timber', size: [1.2, 2.4], contrast: 0.9, hues: 'ratio', wear: { strength: 0.6 } },
  profiledSheet: { file: 'profiled-sheet', size: [2.3, 2.4], contrast: 1, hues: 'own', metalness: 0.2, isOutside: true, isSlippery: true },
  waveSheet: { file: 'wave-sheet', size: [2.25, 3.2], contrast: 1, hues: 'own', isOutside: true },
  boards: { file: 'boards', size: [3.6, 2.4], contrast: 1, hues: 'own', wear: { strength: 0.8 } },
  siding: { file: 'siding', size: [3.66, 2.3], contrast: 1, hues: 'ratio', wear: { strength: 0.5 }, dirt: 0.7 },
  whiteBrick: { file: 'white-brick', size: [2.6, 2.4], contrast: 1, hues: 'ratio', wear: { strength: 0.8, courses: 1.2 } },
  /** Smooth new bricks of one colour in thin darker joints; the joints are drawn, only the grain comes from the scan */
  evenBrick: { file: 'white-brick', size: [2.6, 2.4], contrast: 0.12, relief: 0.1, joints: { size: [0.26, 0.077], width: 0.015, stagger: 0.5, depth: 0.9, variety: 0.24 }, wear: { strength: 0.35 }, dirt: 0.6 },
  /** The same bricks of a large public building: nearly one tone, fine joints that hardly show from afar */
  fineBrick: { file: 'white-brick', size: [2.6, 2.4], contrast: 0.12, relief: 0.1, joints: { size: [0.26, 0.077], width: 0.01, stagger: 0.5, depth: 0.5, variety: 0.11 }, wear: { strength: 0.35 }, dirt: 0.6 },
  /** Brickwork under many coats of lime paint: full courses of 7.5 cm whose joints are nearly filled */
  paintedBrick: { file: 'lime-plaster', size: [3, 3], contrast: 0.45, hues: 'ratio', relief: 0.4, joints: { size: [0.25, 0.075], width: 0.009, stagger: 0.5, headerEvery: 2, depth: 0.32, filled: 0.55, unevenness: 1, variety: 0.05 }, wear: { strength: 0.6 } },
  redBrick: { file: 'red-brick', size: [2.6, 2.4], contrast: 1, hues: 'ratio', saturation: 0.65, wear: { strength: 0.8, courses: 1.2 } },
  /** Roads and pavements of landmarks beyond the mapped area, like the ground of the area; laid flat with the turn of a skin piece */
  roadAsphalt: { file: 'asphalt', size: [2.5, 2.5], contrast: 0.8, hues: 'ratio', isOutside: true },
  graniteSlabs: { file: 'granite-slabs', size: [3, 3], contrast: 0.3, relief: 0.3, joints: { size: [0.8, 0.4], width: 0.006, stagger: 0.5, depth: 0.6, variety: 0.07 }, isOutside: true },
  wornConcrete: { file: 'worn-concrete', size: [3, 3], contrast: 1, hues: 'ratio', isOutside: true, wear: { strength: 1 } },
} satisfies Record<string, Surface>

export type PlaceSurface = keyof typeof surfaces
/** Crushed stone is laid by the ground, not on walls, see createGravel */
export type PlaceTexture = PlaceSurface | 'ballast'
export type PlaceTextures = Partial<Record<PlaceTexture, TextureSet>>

export const surfaceNames = Object.keys(surfaces).filter(isSurface)

/** File names of the surfaces that place.json lists */
export function listPlaceTextures(): { name: PlaceTexture; file: string }[] {
  return (place.surfaces ?? []).map((name) => {
    if (name === 'ballast') return { name, file: 'ballast' }
    if (!isSurface(name)) throw new Error(`place.json lists the surface ${String(name)}, which does not exist`)
    return { name, file: surfaces[name].file }
  })
}

/** Materials of the surfaces that the place lists; the others stay undefined and cost nothing */
export function createPlaceMaterials({ textures, stains, environment }: { textures: PlaceTextures; stains: Stains; environment: Environment }) {
  const made: Partial<Record<PlaceSurface, MeshStandardNodeMaterial>> = {}
  for (const name of surfaceNames) {
    const set = textures[name]
    if (!set) continue
    const { file, isOutside, ...look }: Surface = surfaces[name]
    made[name] = createWallMaterial({ ...look, contrast: look.contrast * (place.surfaceContrast?.[name] ?? 1), set, stains: look.wear && stains, environment: isOutside ? environment : undefined })
  }
  return made
}

function isSurface(name: string): name is PlaceSurface {
  return name in surfaces
}
