import { Frustum, Matrix4, type PerspectiveCamera, type Scene, type WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import type { Lighting } from '../rendering/lighting'
import type { Mover, MoverLayer, MoverParts } from './mover'
import { MoverContacts } from './mover-contacts'
import type { MoverGroup } from './mover-group'
import { MoverLamps } from './mover-lamps'
import { MoverShadows } from './mover-shadows'
import { MovingThing } from './moving-thing'

/**
 * Shadow of the sun, dark patch below and lamps of everything that moves. Whatever moves registers once and then only changes its own place;
 * it must not be handed to keepStill(), and its meshes should be in the scene before the materials are prepared.
 */
export class Movers {
  /** on or off, for the shadows from the sun only; takes effect at once */
  shadows = config.movers.shadows
  /** Layers that are hidden now; the meshes themselves are hidden by those */
  private hidden = new Set<MoverLayer>()
  private things = new Set<MovingThing>()
  private people: MoverGroup | undefined = undefined
  private contacts = new MoverContacts()
  private lamps: MoverLamps
  private sunShadows: MoverShadows
  private frustum = new Frustum()
  private projection = new Matrix4()

  /** Create it before the materials are prepared */
  constructor({ renderer, scene, lighting, environment }: { renderer: WebGPURenderer; scene: Scene; lighting: Pick<Lighting, 'lamps' | 'shadows'>; environment: Environment }) {
    this.lamps = new MoverLamps({ lamps: lighting.lamps, environment })
    this.sunShadows = new MoverShadows({ renderer, squares: lighting.shadows.squares, environment })
    scene.add(this.contacts.mesh)
  }

  /** Shows or hides shadow, shade and light of all that belongs to a layer */
  show({ layer, isShown }: { layer: MoverLayer; isShown: boolean }) {
    if (isShown) this.hidden.delete(layer)
    else this.hidden.add(layer)
  }

  register(parts: MoverParts): Mover {
    const thing = new MovingThing({ parts, leave: (leaving) => this.leave(leaving) })
    this.things.add(thing)
    this.sunShadows.add(thing)
    return thing
  }

  /** People share their casters and lay their own dark patches; whoever draws them fills the group before update() */
  addPeople(people: MoverGroup) {
    this.people = people
    this.sunShadows.add(people)
  }

  /** Whether people hold off any light now, so that their outlines are worth their work */
  get needsPeople() {
    return (this.shadows === 'on' && this.sunShadows.hasSun) || this.lamps.isLit
  }

  /** Prepares the shadows of all that is registered beside the page; later ones prepare themselves and have a shadow as soon as they are ready. Call it once the materials are prepared, since the maps are made with them */
  prepare() {
    return this.sunShadows.prepare([...this.things])
  }

  /** Call once per picture, when all movers are in their places and the light has followed the walker */
  update({ camera, seconds }: { camera: PerspectiveCamera; seconds: number }) {
    const people = this.people?.count ? this.people : undefined
    if (this.things.size === 0 && !people) {
      this.sunShadows.show({ things: [], frustum: this.frustum })
      return
    }
    camera.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth)
    const near = this.findNear(camera)
    this.contacts.show({ things: near, frustum: this.frustum })
    this.lamps.update({ things: near, people, position: camera.position, seconds })
    const hasShadows = this.shadows === 'on'
    this.sunShadows.show({ things: hasShadows ? near : [], people: hasShadows ? people : undefined, frustum: this.frustum })
  }

  /** Those within reach that are shown, the nearest first */
  private findNear({ position }: PerspectiveCamera) {
    const near: { thing: MovingThing; distance: number }[] = []
    for (const thing of this.things) {
      if (!thing.parts.object.visible || this.hidden.has(thing.parts.layer ?? 'cars')) continue
      thing.follow()
      const distance = thing.sphere.distanceToPoint(position)
      if (distance < config.movers.reach) near.push({ thing, distance })
    }
    return near.sort((a, b) => a.distance - b.distance).map(({ thing }) => thing)
  }

  private leave(thing: MovingThing) {
    this.things.delete(thing)
    this.lamps.forget(thing)
    this.sunShadows.remove(thing)
    if (this.things.size === 0) this.contacts.mesh.visible = false
  }
}
