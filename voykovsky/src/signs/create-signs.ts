import { Group, Mesh, Sphere, type BufferGeometry, type Material, type PerspectiveCamera, type Vector3 } from 'three/webgpu'
import type { Environment } from '../environment/environment'
import { MeshBuilder } from '../geometry/mesh-builder'
import type { Area } from '../world/area'
import { scatter } from '../world/scatter'
import type { SignWall } from '../world/sign-wall'
import { packGeometry } from '../culling/pack-geometry'
import { addDoorNotes } from './add-door-notes'
import { addStreetBoard } from './add-street-board'
import { addWindowLight } from './add-window-light'
import { addWindowPosters } from './add-window-posters'
import { addWallSign } from './add-wall-sign'
import { BodyBuilder } from './body-builder'
import { createSignPaint } from './create-sign-paint'
import { FlatBuilder } from './flat-builder'
import { GlyphSet } from './glyph-set'
import { placeSign, type Taken } from './place-sign'
import type { GlyphData, SignData, WallSign } from './sign-data'
import type { SignKit } from './sign-kit'
import { TextAtlas } from './text-atlas'

/** Side of the squares that show their exact letters together, and how close the camera must come */
const [cellSize, sharpDistance] = [36, 32]
/** Half the room a downpipe takes */
const pipeHalf = 0.09
/** Before this hour only shops that never close are lit */
const opening = 7

/** Shop signs, awnings, window posters and adverts from data; signWalls says where the facades have room for them */
export function createSigns({ area, data, glyphs: outlines, signWalls, environment, lightPool }: { area: Area; data: SignData; glyphs: GlyphData; signWalls: Map<string, SignWall>; environment: Environment; lightPool: Material }) {
  const glyphs = new GlyphSet(outlines)
  const print = new PrintGrid()
  const kit: SignKit = { area, glyphs, atlas: new TextAtlas({ glyphs, boards: data.boards.length }), body: new BodyBuilder(), letters: new BodyBuilder(), flat: new FlatBuilder(), print, pools: new MeshBuilder() }
  const lost = addWalls({ kit, walls: data.walls.filter(({ isPlaced }) => isPlaced), signWalls, posters: data.windowPosters })
  for (const board of data.boards) addStreetBoard({ kit, board })
  const [paint, ink] = [createSignPaint({ environment }), createSignPaint({ environment, atlas: kit.atlas.createTexture() })]
  const signs = new Signs({ environment, lost })
  signs.addWhole({ geometry: kit.body.build(), material: paint, castShadow: true })
  signs.addWhole({ geometry: kit.flat.build(), material: ink, renderOrder: 1 })
  signs.addPools({ geometry: kit.pools.build(), material: lightPool })
  const shopLight = new HourGrid()
  for (const wall of signWalls.values()) addWindowLight({ area, wall, pickBuilder: (until) => shopLight.at(until) })
  for (const { until, geometry } of shopLight.build()) signs.addPools({ geometry, material: lightPool, until })
  for (const { near, sphere } of kit.letters.buildCells(cellSize)) signs.addSharp({ geometry: near, sphere, material: paint })
  for (const geometry of print.build()) signs.addSharp({ geometry, sphere: measure(geometry), material: ink, renderOrder: 2 })
  return signs
}

function addWalls({ kit, walls, signWalls, posters }: { kit: SignKit; walls: WallSign[]; signWalls: Map<string, SignWall>; posters: SignData['windowPosters'] }) {
  // walls of buildings that something else replaced
  const missing = walls.filter((sign) => !signWalls.has(keyOf(sign))).map(({ id }) => id)
  const lost = [...signWalls].flatMap(([key, wall]) => {
    const signs = walls.filter((sign) => keyOf(sign) === key)
    if (!signs.length) return []
    const taken = wall.pipes.map((u): Taken => [u - pipeHalf, u + pipeHalf, -Infinity, Infinity])
    const seed = scatter(key.length + wall.face.length, 1)
    addDoorNotes({ kit, wall, signs, seed, hasPosters: !posters })
    if (posters) addWindowPosters({ kit, wall, signs, posters })
    return [...signs].sort((a, b) => Number(b.isPhoto) - Number(a.isPhoto)).flatMap((sign, i) => {
      const place = placeSign({ sign, wall, area: kit.area, taken })
      if (!place) return [sign.id]
      addWallSign({ kit, sign, wall, place, seed: scatter(seed, i) })
      return []
    })
  })
  return [...missing, ...lost]
}

function keyOf({ building, part, edge }: WallSign) {
  return `${building},${part},${edge}`
}

function measure(geometry: BufferGeometry) {
  geometry.computeBoundingSphere()
  return geometry.boundingSphere ?? new Sphere()
}

class PrintGrid {
  private readonly cells = new Map<string, FlatBuilder>()

  at({ x, z }: Vector3) {
    const key = `${Math.floor(x / cellSize)},${Math.floor(z / cellSize)}`
    const cell = this.cells.get(key) ?? new FlatBuilder()
    this.cells.set(key, cell)
    return cell
  }

  build() {
    return [...this.cells.values()].map((cell) => cell.build())
  }
}

/** Light in front of the shop windows by the hour at which they go dark */
class HourGrid {
  private readonly parts = new Map<number, MeshBuilder>()

  at(until: number) {
    const part = this.parts.get(until) ?? new MeshBuilder()
    this.parts.set(until, part)
    return part
  }

  build() {
    return [...this.parts].map(([until, part]) => ({ until, geometry: part.build() }))
  }
}

interface Part { geometry: BufferGeometry; material: Material; castShadow?: boolean; renderOrder?: number }

/** Call update(camera) every frame before the shadows */
class Signs extends Group {
  /** Signs that found no room, for the scripts that check the data */
  readonly lost: string[]
  private readonly environment: Environment
  private readonly sharp: { mesh: Mesh; sphere: Sphere }[] = []
  private readonly night: { mesh: Mesh; until: number }[] = []

  constructor({ environment, lost }: { environment: Environment; lost: string[] }) {
    super()
    this.name = 'signs'
    this.environment = environment
    this.lost = lost
  }

  addWhole({ geometry, material, castShadow = false, renderOrder = 0 }: Part) {
    const mesh = new Mesh(packGeometry(geometry), material)
    mesh.castShadow = castShadow
    mesh.receiveShadow = true
    mesh.renderOrder = renderOrder
    this.add(mesh)
    return mesh
  }

  addPools({ until = 24, ...part }: Part & { until?: number }) {
    this.night.push({ mesh: this.addWhole(part), until })
  }

  addSharp({ sphere, ...part }: Part & { sphere: Sphere }) {
    this.sharp.push({ mesh: this.addWhole(part), sphere })
  }

  update({ position }: PerspectiveCamera) {
    for (const { mesh, sphere } of this.sharp) mesh.visible = sphere.distanceToPoint(position) < sharpDistance
    const { settings: { hour }, uniforms: { lamps } } = this.environment
    for (const { mesh, until } of this.night) mesh.visible = lamps.value > 0.001 && (until >= 24 || (hour < until && hour > opening))
  }
}
