import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Float32BufferAttribute } from 'three/webgpu'
import { createFallenLoadMaterial } from '../materials/create-fallen-load-material'
import type { Environment } from '../environment/environment'
import type { Tree } from './plan-forest'

/** Metres up to which lumps are drawn, and the most of them */
export const fallenReach = 34
const most = 1200
const sides = 7
/** Rings of a lump from its foot up, as shares of its radius */
const rings = [{ wide: 1, high: -0.12 }, { wide: 0.72, high: 0.3 }]
const top = 0.46

/** Lumps of snow below trees whose boughs have dumped it; nothing is drawn before that */
export class FallenLoads {
  readonly mesh: Mesh<InstancedBufferGeometry>
  private lumps = new InstancedBufferAttribute(new Float32Array(most * 4), 4)
  private environment: Environment
  private count = 0

  constructor(environment: Environment) {
    this.environment = environment
    this.mesh = new Mesh(createLump(), createFallenLoadMaterial(environment))
    this.mesh.geometry.setAttribute('lump', this.lumps)
    this.mesh.frustumCulled = false
    this.mesh.receiveShadow = true
    this.mesh.visible = false
  }

  start() {
    this.count = 0
  }

  add({ fallen }: Tree) {
    for (const { x, y, z, size } of fallen) if (this.count < most) this.lumps.setXYZW(this.count++, x, y, z, size)
  }

  finish() {
    this.mesh.geometry.instanceCount = this.count
    this.lumps.needsUpdate = true
    this.update()
  }

  update() {
    const { branchSnow, branchLimit } = this.environment.uniforms
    this.mesh.visible = this.count > 0 && branchSnow.value > branchLimit.value - 0.02
  }
}

/** Low uneven dome with a radius of 1, whose foot lies below the ground */
function createLump() {
  const geometry = new InstancedBufferGeometry()
  const corners = rings.flatMap(({ wide, high }, r) => Array.from({ length: sides }, (_, i) => {
    const angle = ((i + r * 0.5) / sides) * Math.PI * 2
    const reach = wide * (1 + Math.sin(i * 2.6 + r) * 0.16)
    return [Math.cos(angle) * reach, high + Math.sin(i * 1.9 + r * 2) * 0.06, Math.sin(angle) * reach]
  }))
  corners.push([0.08, top, -0.05])
  const normals = corners.map(([x, y, z]) => {
    const up = 0.35 + Math.max(y, 0) * 2.2
    const long = Math.hypot(x, up, z)
    return [x / long, up / long, z / long]
  })
  geometry.setAttribute('position', new Float32BufferAttribute(corners.flat(), 3))
  geometry.setAttribute('normal', new Float32BufferAttribute(normals.flat(), 3))
  geometry.setIndex(Array.from({ length: sides }, (_, i) => {
    const next = (i + 1) % sides
    return [i, i + sides, next, next, i + sides, next + sides, i + sides, sides * 2, next + sides]
  }).flat())
  return geometry
}
