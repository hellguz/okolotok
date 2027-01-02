import { type Frustum, Scene, Sphere, Vector3, type WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { shadowRim, type ShadowLevel } from '../rendering/cached-shadow-node'
import { ShadowSquare } from './shadow-square'
import type { ShadowThing } from './shadow-thing'

/** Metres after which the shadow of a low sun is not looked for any more */
const longest = 120

/** Shadows of movers from the sun, drawn into the kept maps around the walker. In the map of the whole area they have none: beyond about 75 m the shadow of a car is a few pixels */
export class MoverShadows {
  private renderer: WebGPURenderer
  private environment: Environment
  /** Outlines of the movers and what fills the maps again, never part of a picture */
  private scene = new Scene()
  private squares: ShadowSquare[]
  /** Movers whose outlines the graphics chip does not know yet */
  private waiting = new Set<ShadowThing>()
  private isPreparing = false
  private swept = new Sphere()
  private aside = new Vector3()

  constructor({ renderer, squares, environment }: { renderer: WebGPURenderer; squares: ShadowLevel[]; environment: Environment }) {
    this.renderer = renderer
    this.environment = environment
    this.squares = squares.map((level) => new ShadowSquare({ renderer, scene: this.scene, level }))
  }

  add(thing: ShadowThing) {
    this.waiting.add(thing)
    for (const { mesh } of thing.casters) this.scene.add(mesh)
  }

  remove(thing: ShadowThing) {
    this.waiting.delete(thing)
    for (const { mesh } of thing.casters) this.scene.remove(mesh)
  }

  /** Compiles beside the page what the maps need; without maps there is nothing to do yet */
  async prepare(things: ShadowThing[]) {
    const { map, camera } = this.squares[0].level.light.shadow
    if (!map || this.isPreparing) return
    this.isPreparing = true
    const { renderer, scene } = this
    const before = renderer.getRenderTarget()
    for (const object of scene.children) object.visible = true
    renderer.setRenderTarget(map)
    // all is listed before the first wait, so the target can go back at once
    const compiled = renderer.compileAsync(scene, camera)
    renderer.setRenderTarget(before)
    for (const object of scene.children) object.visible = false
    await compiled
    for (const thing of things) {
      thing.isReady = true
      this.waiting.delete(thing)
    }
    this.isPreparing = false
  }

  /** Call once per picture with the movers near the walker, the nearest first; people have places of their own and take none from them */
  show({ things, people, frustum }: { things: ShadowThing[]; people?: ShadowThing; frustum: Frustum }) {
    if (this.waiting.size > 0) void this.prepare([...this.waiting])
    const seen = this.hasSun ? [...this.findSeen({ things, frustum }).slice(0, config.movers.most), ...(people ? this.findSeen({ things: [people], frustum }) : [])] : []
    if (seen.length === 0 && this.squares.every(({ isIdle }) => isIdle)) return
    for (const thing of seen) thing.placeCasters()
    this.squares.forEach((square, i) => square.show(seen.filter((thing) => this.counts({ thing, level: square.level, inner: this.squares[i - 1]?.level }))))
  }

  private findSeen({ things, frustum }: { things: ShadowThing[]; frustum: Frustum }) {
    return things.filter((thing) => thing.isReady && this.isInPicture({ thing, frustum }))
  }

  /** False at night, under thick cloud and without shadow maps */
  get hasSun() {
    const { sunDirection, sunLight: { r, g, b } } = this.environment
    return this.renderer.shadowMap.enabled && sunDirection.y > 0 && r + g + b > 0
  }

  /** The mover itself or any part of its shadow */
  private isInPicture({ thing, frustum }: { thing: ShadowThing; frustum: Frustum }) {
    const { swept } = this
    swept.copy(thing.sphere)
    swept.center.addScaledVector(this.findShadowEnd(thing), 0.5)
    swept.radius += this.aside.length() / 2
    return frustum.intersectsSphere(swept)
  }

  /** From a mover to the end of its shadow, over the ground */
  private findShadowEnd({ tallest }: ShadowThing) {
    const { x, y, z } = this.environment.sunDirection
    const level = Math.max(Math.hypot(x, z), 1e-6)
    const length = Math.min((tallest * level) / Math.max(y, 1e-3), longest)
    return this.aside.set((-x / level) * length, 0, (-z / level) * length)
  }

  /** True if any pixel that a mover may shade reads this square, and not only the one inside of it */
  private counts({ thing, level: { centre, reach }, inner }: { thing: ShadowThing; level: ShadowLevel; inner?: ShadowLevel }) {
    const { center, radius } = thing.sphere
    const end = this.findShadowEnd(thing)
    const [x, z] = [center.x - centre.x, center.z - centre.z]
    const share = Math.min(Math.max(-(x * end.x + z * end.z) / Math.max(end.lengthSq(), 1e-6), 0), 1)
    const nearest = Math.hypot(x + end.x * share, z + end.z * share) - radius
    if (nearest > reach * shadowRim.to) return false
    if (!inner) return true
    const [toStart, toEnd] = [Math.hypot(center.x - inner.centre.x, center.z - inner.centre.z), Math.hypot(center.x + end.x - inner.centre.x, center.z + end.z - inner.centre.z)]
    return Math.max(toStart, toEnd) + radius > inner.reach * shadowRim.from
  }
}
