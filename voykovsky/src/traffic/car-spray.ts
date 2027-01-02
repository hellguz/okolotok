import { DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, MathUtils, Mesh, MeshBasicNodeMaterial, PlaneGeometry, type PerspectiveCamera, type TextureNode, type Vector3 } from 'three/webgpu'
import { attribute, cameraPosition, cross, Fn, getViewPosition, mix, mx_noise_float, positionGeometry, positionView, screenUV, smoothstep, uniform, uv, varying, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { parkedVehicles } from '../geometry/parked-vehicles'
import { carNumbers, carStride } from './car-numbers'
import type { CarTraffic } from './car-traffic'

/** Puffs in the air behind one car, and at most in all */
const perCar = 10
const most = 200
/** Metres behind the wheels after which a puff has settled, and from the eye up to which any are drawn */
const trail = 8
const farthest = 75
/** Metres per second from which wheels throw something up, and at which it is most */
const thrown = { from: 5, to: 15 }
/** How dense a puff gets: water, slush, dry snow */
const dense = { water: 1.5, slush: 0.9, snow: 1.1 }
const stride = 8

/** Mist of water or dust of snow behind the wheels of near cars, drawn onto the finished picture like snowflakes; a puff stays where it was thrown up while the car drives on */
export class CarSpray {
  readonly mesh: Mesh<InstancedBufferGeometry, MeshBasicNodeMaterial>
  private readonly numbers = new Float32Array(most * stride)
  private readonly buffer = new InstancedInterleavedBuffer(this.numbers, stride)
  private readonly environment: Environment
  private readonly camera: PerspectiveCamera
  private readonly snowy = uniform(0)
  private count = 0

  constructor({ environment, camera, depth }: { environment: Environment; camera: PerspectiveCamera; depth: TextureNode }) {
    this.environment = environment
    this.camera = camera
    this.buffer.setUsage(DynamicDrawUsage)
    const plane = new PlaneGeometry(1, 1)
    const geometry = new InstancedBufferGeometry()
    geometry.setIndex(plane.index)
    for (const name of ['position', 'normal', 'uv']) geometry.setAttribute(name, plane.getAttribute(name))
    geometry.setAttribute('spot', new InterleavedBufferAttribute(this.buffer, 4, 0))
    geometry.setAttribute('puff', new InterleavedBufferAttribute(this.buffer, 2, 4))
    this.mesh = new Mesh(geometry, this.createMaterial(depth))
    this.mesh.frustumCulled = false
    this.mesh.visible = false
  }

  /** Call once per picture, with the numbers of CarPoses */
  update({ cars, numbers, eye }: { cars: CarTraffic; numbers: Float32Array; eye: Vector3 }) {
    const { wetness, slush, streetSnow, ice } = this.environment.uniforms
    const snow = MathUtils.clamp(streetSnow.value / 0.02, 0, 1) * (1 - Math.min(slush.value, 1))
    const density = Math.max(wetness.value * dense.water * (1 - ice.value), Math.min(slush.value, 1) * dense.slush, snow * dense.snow)
    this.count = 0
    if (density > 0.01) for (let car = 0; car < cars.capacity; car++) if (cars.seen[car] === 1 && cars.speed[car] > thrown.from) this.throwUp({ car, cars, numbers, eye, density })
    this.mesh.visible = this.count > 0
    if (this.count === 0) return
    this.snowy.value = snow
    this.mesh.geometry.instanceCount = this.count
    this.buffer.clearUpdateRanges()
    this.buffer.addUpdateRange(0, this.count * stride)
    this.buffer.needsUpdate = true
  }

  /** After the picture was put together anew; puffs hide behind the depth of the new one */
  readDepth(depth: TextureNode) {
    this.mesh.material.dispose()
    this.mesh.material = this.createMaterial(depth)
  }

  private throwUp({ car, cars, numbers, eye, density }: { car: number; cars: CarTraffic; numbers: Float32Array; eye: Vector3; density: number }) {
    const at = car * carStride + carNumbers.place
    const [x, y, z] = [numbers[at], numbers[at + 1], numbers[at + 2]]
    const distance = Math.hypot(x - eye.x, y - eye.y, z - eye.z)
    if (distance > farthest) return
    const { length, width, wheel: { rear } } = parkedVehicles[cars.body[car]].body
    const strength = density * MathUtils.smoothstep(cars.speed[car], thrown.from, thrown.to) * MathUtils.smoothstep(farthest - distance, 0, 20)
    const [east, south] = [Math.cos(cars.heading[car]), Math.sin(cars.heading[car])]
    const slope = numbers[car * carStride + carNumbers.lean]
    for (let i = 0; i < perCar && this.count < most; i++) {
      const age = (cars.metres[car] / trail + i / perCar) % 1
      const back = Math.max(rear, -length / 2 + 0.3) - age * trail
      const side = (i % 2 === 0 ? 1 : -1) * (width / 2 - 0.15) * (1 + age * 0.3)
      const to = this.count++ * stride
      this.numbers[to] = x + east * back - south * side
      this.numbers[to + 1] = y + slope * back + 0.18 + age * 0.45
      this.numbers[to + 2] = z + south * back + east * side
      this.numbers[to + 3] = 0.45 + age * 1.5
      this.numbers[to + 4] = strength * Math.min(age * 7, 1) * (1 - age) ** 1.3
      this.numbers[to + 5] = ((cars.chance[car] * 41 + i * 0.37) % 1) * 30
    }
  }

  private createMaterial(depth: TextureNode) {
    const { uniforms: { daylight, lamps, dullDay } } = this.environment
    const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false })
    const spot = attribute<'vec4'>('spot', 'vec4')
    const puff = attribute<'vec2'>('puff', 'vec2')
    material.positionNode = Fn(() => {
      const towards = spot.xyz.sub(cameraPosition).normalize().toVar()
      const aside = cross(towards, vec3(0, 1, 0)).normalize().toVar()
      return spot.xyz.add(aside.mul(positionGeometry.x).add(cross(aside, towards).mul(positionGeometry.y.mul(0.8))).mul(spot.w))
    })()
    const at = uv().sub(0.5).mul(2)
    const cloud = mx_noise_float(vec3(at.mul(1.8), varying(puff.y))).mul(0.6).add(0.75)
    const night = mix(vec3(0.05, 0.055, 0.07), vec3(0.3, 0.26, 0.21), lamps.min(1))
    const day = mix(vec3(0.6, 0.62, 0.65), vec3(0.8, 0.81, 0.83), this.snowy).mul(mix(1, 0.85, dullDay))
    material.colorNode = mix(night, day, daylight)
    const solid = getViewPosition(screenUV, depth.sample(screenUV).r, uniform(this.camera.projectionMatrixInverse)).z
    // no hard edge where a puff touches the road or the car
    material.opacityNode = smoothstep(1, 0, at.length()).mul(cloud).mul(varying(puff.x)).mul(smoothstep(0, 0.35, positionView.z.sub(solid)))
    return material
  }
}
