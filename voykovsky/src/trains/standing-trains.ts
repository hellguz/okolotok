import { Group, Mesh, Vector4, type BufferGeometry, type Material } from 'three/webgpu'
import type { Environment } from '../environment/environment'
import type { GlyphSet } from '../signs/glyph-set'
import { createTramMaterials, type TramState } from '../trams/create-tram-materials'
import type { Area } from '../world/area'
import { groundHeight } from '../world/ground-height'
import type { TrainCar, TrainModel } from '../world/railway/railway'
import { createBoxCar } from './create-box-car'
import { createCommuterCar } from './create-commuter-car'
import { createGondola } from './create-gondola'
import { createHopper } from './create-hopper'
import { createLocomotive } from './create-locomotive'
import { createTankCar } from './create-tank-car'
import { packGeometry } from '../culling/pack-geometry'

interface Shapes { painted: BufferGeometry; glass: BufferGeometry | undefined }

const day = { lamps: new Vector4(0.9, 0.02, 0.35, 0.3), doors: 0.3 }
const night = { lamps: new Vector4(2.2, 0.4, 0.8, 0.8), doors: 0.8 }
/** Brake dust and rain leave more on freight cars */
const dirt = { passenger: 0.45, freight: 0.9 }
/** The same car comes in three designs at most, so that their geometry is shared */
const designs: Record<TrainModel, number> = { 'commuter-head': 1, 'commuter-car': 2, locomotive: 1, tank: 3, gondola: 3, hopper: 3, 'box-car': 3 }

/** Trains that stand on the tracks. Call update when the light changes; an empty list of trains gives an empty group */
export class StandingTrains extends Group {
  private readonly environment: Environment
  private readonly states: TramState[] = []

  constructor({ area, glyphs, environment }: { area: Area; glyphs: GlyphSet; environment: Environment }) {
    super()
    this.name = 'trains'
    this.environment = environment
    const trains = area.railway?.trains ?? []
    if (trains.length === 0) return
    const materials = createTramMaterials({ environment })
    const shapes = new Map<string, Shapes>()
    for (const { cars } of trains) cars.forEach((car, i) => this.addCar({ area, glyphs, car, design: i % designs[car[0]], shapes, materials }))
    this.update()
  }

  /** Lamps and the light inside follow the daylight */
  update() {
    const { daylight, lamps } = this.environment.uniforms
    const share = Math.max(1 - daylight.value, Math.min(lamps.value, 1))
    for (const { lamps: own, signals } of this.states) {
      own.lerpVectors(day.lamps, night.lamps, share)
      signals.x = day.doors + (night.doors - day.doors) * share
    }
  }

  private addCar({ area, glyphs, car: [model, x, z, angle], design, shapes, materials }: { area: Area; glyphs: GlyphSet; car: TrainCar; design: number; shapes: Map<string, Shapes>; materials: { painted: Material; glass: Material } }) {
    const key = `${model} ${design}`
    const { painted, glass } = shapes.get(key) ?? createShapes({ model, design, glyphs })
    shapes.set(key, { painted, glass })
    const isFreight = !model.startsWith('commuter')
    const state: TramState = { lamps: new Vector4(), signals: new Vector4(0, 0, 0, isFreight ? dirt.freight : dirt.passenger) }
    this.states.push(state)
    const place = new Group()
    place.name = key
    place.position.set(x, groundHeight({ area, x, z }) + (area.railway?.railTop ?? 0), z)
    place.rotation.y = angle
    for (const [geometry, material] of [[painted, materials.painted], [glass, materials.glass]] as const) {
      if (!geometry) continue
      const mesh = new Mesh(geometry, material)
      mesh.userData.tram = state
      mesh.castShadow = geometry === painted
      mesh.receiveShadow = true
      place.add(mesh)
    }
    this.add(place)
    place.updateMatrixWorld(true)
  }
}

function createShapes({ model, design, glyphs }: { model: TrainModel; design: number; glyphs: GlyphSet }): Shapes {
  const { painted, glass } = createModel({ model, design, glyphs })
  // the parts of trams hang on bones, those of a standing train do not
  for (const geometry of [painted, glass]) {
    geometry?.deleteAttribute('skinIndex')
    geometry?.deleteAttribute('skinWeight')
    geometry?.computeBoundingSphere()
    if (geometry) packGeometry(geometry)
  }
  return { painted, glass }
}

function createModel({ model, design, glyphs }: { model: TrainModel; design: number; glyphs: GlyphSet }): Shapes {
  if (model === 'commuter-head') return createCommuterCar({ glyphs, hasCab: true, design })
  if (model === 'commuter-car') return createCommuterCar({ glyphs, hasCab: false, design })
  if (model === 'locomotive') return createLocomotive({ glyphs })
  if (model === 'tank') return createTankCar({ glyphs, design })
  if (model === 'gondola') return createGondola({ glyphs, design })
  if (model === 'hopper') return createHopper({ glyphs, design })
  return createBoxCar({ glyphs, design })
}
