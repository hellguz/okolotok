import { BufferAttribute, BufferGeometry, Group, Mesh, ShapeUtils, Vector2 } from 'three/webgpu'
import type { Environment } from '../../environment/environment'
import type { Pond } from '../area'
import { createPondMaterial } from './create-pond-material'
import { PondCamera, type PondView } from './pond-camera'
import { PondMirror } from './pond-mirror'

/** Frames without a change of light after which new pictures are taken, and the most that they wait while it goes on changing */
const wait = { calm: 20, most: 900 }
/** Change of snow or ice that shows in the mirrored surroundings */
const mostDrift = 0.12

/** Level still water of area.ponds. Its surroundings are photographed once when the page runs and again after every change of hour, date or weather, never in other frames */
export class Ponds {
  readonly group = new Group()
  readonly mirrors: PondMirror[]
  private readonly environment: Environment
  private readonly camera = new PondCamera()
  private taking: Generator<void> | undefined = undefined
  private isStale = true
  /** Frames since the last change, and since the first one that no picture shows yet */
  private calm = 0
  private waited = 0
  private cover = 0

  /** side is the width of one side of the cube pictures */
  constructor({ ponds, environment, side }: { ponds: Pond[]; environment: Environment; side: number }) {
    this.environment = environment
    this.mirrors = ponds.map((pond) => new PondMirror({ pond, side }))
    for (const mirror of this.mirrors) {
      const mesh = new Mesh(createSurface(mirror.pond), createPondMaterial({ mirror, environment }))
      mesh.receiveShadow = true
      this.group.add(mesh)
    }
    environment.onChange(() => { this.calm = 0; this.isStale = true })
  }

  /** Call before everything that is sorted by the view of the visitor, as a picture sorts it for its own */
  update(view: () => PondView) {
    if (this.taking) {
      if (this.taking.next().done) this.taking = undefined
      return
    }
    if (this.hasDrifted()) this.isStale = true
    if (!this.isStale) return
    this.calm++
    this.waited++
    if (this.environment.isBusy || (this.calm < wait.calm && this.waited < wait.most)) return
    this.isStale = false
    this.calm = 0
    this.waited = 0
    this.cover = this.readCover()
    this.taking = this.camera.take({ mirrors: this.mirrors, view })
  }

  private hasDrifted() {
    return Math.abs(this.readCover() - this.cover) > mostDrift
  }

  private readCover() {
    const { snowCover, ice } = this.environment.uniforms
    return snowCover.value + ice.value
  }
}

/** One flat face over the ring, which lies within the bank */
function createSurface({ ring, level }: Pond) {
  const drawn = ring.map(([x, z]) => new Vector2(x, z))
  // the faces always run one way round, whichever way the ring does; turned over they look up
  const outline = ShapeUtils.isClockWise(drawn) ? drawn.reverse() : drawn
  const faces = ShapeUtils.triangulateShape(outline, [])
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(outline.flatMap(({ x, y }) => [x, level, y])), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(ring.flatMap(() => [0, 1, 0])), 3))
  geometry.setIndex(faces.flatMap(([a, b, c]) => [a, c, b]))
  return geometry
}
