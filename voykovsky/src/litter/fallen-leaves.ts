import { Group, IndirectStorageBufferAttribute, Matrix4, Mesh, Vector2, type ComputeNode, type Object3D, type PerspectiveCamera, type WebGPURenderer } from 'three/webgpu'
import { atomicAdd, atomicStore, float, floor, Fn, fract, hash, If, instancedArray, instanceIndex, max, mod, smoothstep, step, storage, uniform, vec2, vec4 } from 'three/tsl'
import { config } from '../config'
import { createFallenLeafMaterial } from './create-fallen-leaf-material'
import { createLeafGeometry } from './create-leaf-geometry'
import { createLeafShadeMaterial } from './create-leaf-shade-material'
import { findLeafPlace, type LeafGround } from './find-leaf-place'
import { pickLeafKind } from './pick-leaf-kind'

/** Room around the view in shares of it */
const viewMargin = 1.1

/** What follows the numbers of config.litter: the meshes, the steps that pick the leaves in view, and everything that has to be let go of */
interface Made { meshes: Mesh[]; steps: ComputeNode[]; owned: { dispose: () => void }[] }

/** Curled leaves within a few metres of the walker, over the ones painted on the ground. They wrap around the walker like the grass, and the graphics chip picks the ones in view */
export class FallenLeaves {
  readonly group = new Group()
  private renderer: WebGPURenderer
  private ground: LeafGround
  private steps: ComputeNode[] = []
  private owned: Made['owned'] = []
  private viewer = uniform(new Vector2())
  private view = uniform(new Matrix4())

  constructor({ renderer, ground }: { renderer: WebGPURenderer; ground: LeafGround }) {
    this.renderer = renderer
    this.ground = ground
    this.show(this.build())
  }

  /** Makes the leaves again after config.litter has changed. prepare compiles what it is given beside the page; the leaves before stay until then */
  async remake(prepare: (made: Object3D) => Promise<void>) {
    const made = this.build()
    await this.renderer.compileComputeAsync(made.steps)
    for (const mesh of made.meshes) await prepare(mesh)
    const before = this.owned
    this.group.clear()
    this.show(made)
    for (const one of before) one.dispose()
  }

  /** Call once per frame, before drawing */
  update(camera: PerspectiveCamera) {
    this.group.visible = this.ground.environment.uniforms.litter.value > 0
    if (!this.group.visible) return
    camera.updateMatrixWorld()
    this.viewer.value.set(camera.position.x, camera.position.z)
    this.view.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.renderer.compute(this.steps)
  }

  private show({ meshes, steps, owned }: Made) {
    this.steps = steps
    this.owned = owned
    this.group.add(...meshes)
  }

  private build(): Made {
    const { ground } = this
    const { count } = config.litter
    const geometry = createLeafGeometry()
    const draw = new IndirectStorageBufferAttribute(new Uint32Array([geometry.index?.count ?? 0, 0, 0, 0, 0]), 5)
    geometry.setIndirect(draw)
    const drawn = storage(draw, 'uint').toAtomic().element(1)
    // place, with kind and half length in w as whole and fraction, and the number of the leaf
    const [places, seeds] = [instancedArray(count, 'vec4'), instancedArray(count, 'uint')]
    const pick = Fn(() => {
      const { spot, height, kind, size } = this.findLeaf()
      const seen = this.view.mul(vec4(spot.x, height, spot.y, 1)).toVar()
      const edge = seen.w.mul(viewMargin).add(0.3)
      const isInView = seen.w.greaterThan(-0.3).and(seen.x.abs().lessThan(edge)).and(seen.y.abs().lessThan(edge))
      If(size.greaterThan(0.004).and(isInView), () => {
        const slot = atomicAdd(drawn, 1).toVar()
        places.element(slot).assign(vec4(spot.x, height, spot.y, kind.add(size)))
        seeds.element(slot).assign(instanceIndex)
      })
    })
    const steps = [Fn(() => { atomicStore(drawn, 0) })().compute(1), pick().compute(count)]
    const { environment } = ground
    const { wetness, litterDecay } = environment.uniforms
    const [place, seed] = [places.element(instanceIndex), seeds.element(instanceIndex)]
    const flat = max(wetness.mul(0.9), litterDecay.mul(0.6))
    const pose = { kind: floor(place.w), size: fract(place.w), seed, yaw: hash(seed.add(5)).mul(6.283), tilt: hash(seed.add(7)).sub(0.5).mul(1.1).mul(flat.mul(-0.93).add(1)), flat }
    const materials = [createLeafShadeMaterial({ environment, pose, middle: place.xyz }), createFallenLeafMaterial({ environment, pose, middle: place.xyz })]
    const [shade, leaves] = materials.map((material) => new Mesh(geometry, material))
    leaves.receiveShadow = true
    for (const mesh of [shade, leaves]) mesh.frustumCulled = false
    return { meshes: [shade, leaves], steps, owned: [...steps, places.value, seeds.value, draw, geometry, ...materials] }
  }

  /** The leaf with the number instanceIndex; size 0 where none lies */
  private findLeaf() {
    const { radius } = config.litter
    const corner = this.viewer.sub(radius)
    const seed = vec2(hash(instanceIndex.add(310007)), hash(instanceIndex.add(520021))).mul(radius * 2)
    const spot = mod(seed.sub(corner), radius * 2).add(corner).toVar()
    const { density, maple, small, ground, crushed } = findLeafPlace({ ...this.ground, place: spot })
    const { kind, size } = pickLeafKind({ seed: instanceIndex, maple, small })
    // they grow out of the painted ones instead of popping up, and vanish under snow
    const grown = smoothstep(radius, radius * 0.65, spot.sub(this.viewer).length())
    const chance = hash(instanceIndex.add(23))
    const isThere = smoothstep(chance, chance.add(0.06), density)
    const { snowDepth, litterDecay } = this.ground.environment.uniforms
    // rotten leaves lie closer together, so fewer stand out, and wheels leave few in one piece
    const whole = smoothstep(0, 0.2, hash(instanceIndex.add(29)).sub(litterDecay.mul(0.95)).add(0.2)).mul(step(crushed.mul(0.8), hash(instanceIndex.add(31))))
    return { spot, height: ground, kind, size: size.mul(grown).mul(isThere).mul(whole).mul(float(1).sub(snowDepth.mul(35)).clamp()).toVar() }
  }
}
