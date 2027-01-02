import { Group, Matrix4, Vector3, type ComputeNode, type DataTexture, type Node, type Object3D, type PerspectiveCamera, type WebGPURenderer } from 'three/webgpu'
import { uniform } from 'three/tsl'
import { config } from '../config'
import type { Sight } from '../culling/sight'
import type { Environment } from '../environment/environment'
import { findDayOfYear } from '../environment/find-day-of-year'
import { followYear } from '../environment/follow-year'
import type { TrackMap } from '../materials/create-track-map'
import { createBlades } from './grass/create-blades'
import { readHeight } from './read-height'
import { createVergeLift } from './grass/create-verge-lift'
import { createHerbs } from './grass/create-herbs'
import type { LawnInput } from './grass/find-lawn'
import { GrassLayer } from './grass/grass-layer'
import type { GrassLevel } from './grass/grass-level'
import { GrassScreen } from './grass/grass-screen'
import { grassSteps } from './grass/grass-steps'
import { TramWeeds } from './grass/tram-weeds'
import { grassShade } from './grass/grass-shade'

/** Through the year, as [day, value]: how many dandelions and how much clover flower; the days are usual for Moscow, not read off photos */
const dandelions: [number, number][] = [[118, 0], [128, 1], [146, 1], [158, 0.12], [250, 0.05], [270, 0]]
/** The weeks of the first bloom, in which dandelions stand in clumps and are seen from afar */
const dandelionWeeks: [number, number][] = [[119, 0], [125, 1], [140, 1], [148, 0]]
/** Dandelions on a square metre where they stand thickest, seen from afar */
const dandelionsPerMetre = 6
const clover: [number, number][] = [[155, 0], [170, 1], [225, 0.8], [260, 0]]
/** Metres of a square of herbs and how far they are drawn */
const herbs = { cell: 1.5, reach: 11 }

/** The lawn around the walker: three layers of blades, each reaching further with fewer and wider ones, clover, plantain and dandelions, and the weeds in the joints of the tram slabs */
export class Grass {
  readonly mesh = new Group()
  private readonly renderer: WebGPURenderer
  private readonly environment: Environment
  private steps: ComputeNode[] = []
  /** The layers of blades, which follow config.grass.step, and what stays: herbs and the weeds between the tram slabs */
  private blades: GrassLayer[] = []
  private readonly herbs: GrassLayer
  private readonly createBlades: () => GrassLayer[]
  private readonly screen: GrassScreen
  private readonly weeds: TramWeeds
  private readonly viewer = uniform(new Vector3())
  private readonly view = uniform(new Matrix4())
  private readonly bloom = uniform(new Vector3())

  constructor({ renderer, tracks, heights, ...input }: LawnInput & { renderer: WebGPURenderer; tracks: TrackMap; heights: DataTexture }) {
    this.renderer = renderer
    this.environment = input.environment
    this.screen = new GrassScreen({ area: input.area })
    const readGround = (place: Node<'vec2'>) => readHeight({ map: heights, area: input.area, place })
    const readLift = createVergeLift({ area: input.area })
    const { viewer, view, bloom, screen } = this
    const createLayer = (level: GrassLevel) => new GrassLayer({ ...input, level, readHeight: (at) => readGround(at).add(readLift(at)), screen, viewer, view, bloom })
    this.createBlades = () => findStep(config.grass.step).map(({ blades, bends, ...level }, i) => createLayer({ ...level, geometry: createBlades({ count: blades, bends, seed: 5 + i }), isHerbs: false, heads: bends === 0 ? (dandelionsPerMetre * level.cell ** 2) / blades : 0 }))
    const blades = this.createBlades()
    this.herbs = createLayer({ ...herbs, width: 0, geometry: createHerbs({ cell: herbs.cell, seed: 11 }), isHerbs: true })
    this.weeds = new TramWeeds({ ...input, tracks, readHeight: readGround, viewer, view })
    this.show(blades)
    this.mesh.add(this.herbs.mesh, this.weeds.mesh)
    this.mesh.name = 'grass'
    grassShade.value = 1
    this.followDate()
    input.environment.onChange(() => this.followDate())
  }

  /** Compiles beside the page what places the blades; otherwise the first picture waits seconds for it */
  compile() {
    return this.renderer.compileComputeAsync([...this.steps, ...this.weeds.steps])
  }

  /** Makes the blades again after config.grass.step has changed. prepare compiles what it is given beside the page; the blades before stay until then */
  async remake(prepare: (made: Object3D) => Promise<void>) {
    const made = this.createBlades()
    // one after the other, as a graphics chip that is busy with many new programs at once draws nothing meanwhile
    for (const { steps, mesh } of made) {
      await this.renderer.compileComputeAsync(steps)
      await prepare(mesh)
    }
    const before = this.blades
    this.mesh.remove(...before.map(({ mesh }) => mesh))
    this.show(made)
    for (const layer of before) layer.dispose()
  }

  /** Call once per frame, before drawing and after sight */
  update({ camera, sight }: { camera: PerspectiveCamera; sight: Sight }) {
    camera.updateMatrixWorld()
    this.viewer.value.copy(camera.position)
    this.view.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.screen.update({ x: camera.position.x, z: camera.position.z, sight })
    this.renderer.compute(this.steps)
    if (this.weeds.isNear(camera.position)) this.renderer.compute(this.weeds.steps)
  }

  private show(blades: GrassLayer[]) {
    this.blades = blades
    this.steps = [...blades, this.herbs].flatMap(({ steps }) => steps)
    this.mesh.add(...blades.map(({ mesh }) => mesh))
  }

  private followDate() {
    const day = findDayOfYear(this.environment.settings)
    this.bloom.value.set(followYear({ marks: dandelions, day }), followYear({ marks: clover, day }), followYear({ marks: dandelionWeeks, day })).clampScalar(0, 1)
  }
}

function findStep(name: string) {
  const found = Object.entries(grassSteps).find(([step]) => step === name)
  if (!found) throw new Error(`The lawn has no density ${name}`)
  return found[1]
}
