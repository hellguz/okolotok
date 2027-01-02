import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Scene, Vector3, type PerspectiveCamera, type TextureNode } from 'three/webgpu'
import { attribute, cameraPosition, cross, float, Fn, getViewPosition, mix, mod, positionGeometry, positionView, screenUV, sin, smoothstep, step, time, uniform, uv, varyingProperty, vec3 } from 'three/tsl'
import { createRandom } from '../geometry/create-random'
import type { Environment } from '../environment/environment'
import type { StreetLamps } from '../rendering/street-lamps'
import { pickCloseTrees } from '../trees/pick-close-trees'
import { CrownMap } from './crown-map'
import { isOpen } from './is-open'
import { NearLights } from './near-lights'
import { RainDrips } from './rain-drips'
import { RainDrops } from './rain-drops'
import { RainSplashes } from './rain-splashes'
import type { Area } from '../world/area'
import type { Entrance } from '../world/facade-job'
import type { SignWall } from '../world/sign-wall'
import type { Weather } from './weather'

/** Metres around the walker in which flakes fall, and how many at most */
const box = new Vector3(22, 11, 22)
const most = 12000
/** Metres per second downwards, width in metres, and seconds that a flake smears in the picture */
const flake = { fall: 1.1, width: 0.026, smear: 0.013 }

const axes: ('x' | 'y' | 'z')[] = ['x', 'y', 'z']

/** Snowflakes and rain around the walker, moved by the graphics chip and drawn onto the finished picture; not drawn at all in dry weather */
export class Falling {
  readonly scene = new Scene()
  private geometry = new InstancedBufferGeometry()
  private weather: Weather
  private environment: Environment
  private camera: PerspectiveCamera
  private mesh: Mesh
  private drops: RainDrops
  private splashes: RainSplashes
  private drips: RainDrips
  private crowns: CrownMap
  private nearLights: NearLights
  private ahead = new Vector3()
  /** Metres fallen since the start, repeating with the box */
  private fallen = uniform(new Vector3())
  private speed = uniform(new Vector3())

  constructor({ weather, environment, camera, depth, lamps, area, entrances, signWalls, heightAt }: { weather: Weather; environment: Environment; camera: PerspectiveCamera; depth: TextureNode; lamps: StreetLamps; area: Area; entrances: Entrance[]; signWalls: Map<string, SignWall>; heightAt: (spot: { x: number; z: number }) => number }) {
    this.weather = weather
    this.environment = environment
    this.camera = camera
    const plane = new PlaneGeometry(1, 1)
    const { geometry } = this
    geometry.setIndex(plane.index)
    for (const name of ['position', 'normal', 'uv']) geometry.setAttribute(name, plane.getAttribute(name))
    const random = createRandom(91)
    geometry.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from({ length: most * 4 }, random), 4))
    this.mesh = new Mesh(geometry, this.createMaterial(depth))
    this.mesh.frustumCulled = false
    const crowns = this.crowns = new CrownMap({ environment, trees: [...area.trees, ...pickCloseTrees(area)], heightAt })
    const nearLights = this.nearLights = new NearLights({ environment, entrances, signWalls, heightAt })
    this.drops = new RainDrops({ environment, camera, lamps, nearLights, crowns, depth })
    this.splashes = new RainSplashes({ environment, camera, lamps, nearLights, crowns, depth })
    this.drips = new RainDrips({ environment, camera, lamps, nearLights, crowns, depth, area, heightAt })
    this.scene.add(this.mesh, this.splashes, this.drops, this.drips)
    this.scene.visible = false
  }

  update(seconds: number) {
    const { rain, snowfall, wind, wetness } = this.weather.state
    const gust = this.environment.uniforms.windDirection.value
    const ahead = this.camera.getWorldDirection(this.ahead)
    this.crowns.update({ rain, wetness, seconds })
    if (rain > 0 || this.drips.visible) this.nearLights.update({ position: this.camera.position, ahead, seconds })
    this.drops.update({ rain, wind: [Math.cos(gust) * wind, Math.sin(gust) * wind], ahead, seconds })
    this.splashes.update({ rain, ahead })
    this.drips.update({ rain, ahead, seconds })
    this.scene.visible = rain > 0 || snowfall > 0 || this.drips.visible || this.splashes.visible
    this.mesh.visible = snowfall > 0
    if (snowfall === 0) return
    this.geometry.instanceCount = Math.ceil(most * Math.min(snowfall * 1.1, 1))
    this.speed.value.set(wind * 0.9, -(flake.fall + wind * 0.12), wind * 0.3)
    this.fallen.value.addScaledVector(this.speed.value, seconds)
    // whole boxes are taken off, so numbers stay small and nothing jumps
    for (const axis of axes) this.fallen.value[axis] %= box[axis]
  }

  /** After the picture was put together anew; what falls hides behind the depth of the new one */
  readDepth(depth: TextureNode) {
    for (const material of [this.mesh.material].flat()) material.dispose()
    this.mesh.material = this.createMaterial(depth)
    this.drops.readDepth(depth)
    this.splashes.readDepth(depth)
    this.drips.readDepth(depth)
  }

  private createMaterial(depth: TextureNode) {
    const { environment, camera } = this
    const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false })
    const { daylight, lamps } = environment.uniforms
    const seed = attribute<'vec4'>('seed', 'vec4')
    const far = varyingProperty('float', 'fallingFar')
    const size = vec3(box)
    material.positionNode = Fn(() => {
      const start = seed.xyz.mul(size)
      const sway = vec3(sin(time.mul(seed.w.mul(1.4).add(0.7)).add(seed.x.mul(40))), 0, sin(time.mul(seed.w.add(0.6)).add(seed.z.mul(40)))).mul(0.22)
      const offset = mod(start.add(this.fallen).sub(cameraPosition), size).sub(size.mul(0.5)).toVar()
      const place = offset.add(cameraPosition).toVar()
      const towards = offset.negate().normalize()
      const along = vec3(this.speed).normalize()
      const aside = cross(along, towards).normalize()
      const distance = offset.length()
      // thinner than a pixel would flicker, so far ones keep a least width and fade instead
      const width = float(flake.width).mul(seed.w.mul(seed.w).mul(1.3).add(0.35))
      // and one right before the eye would be a blot
      const drawn = width.max(distance.mul(0.0018)).min(distance.mul(0.011))
      const long = vec3(this.speed).length().mul(flake.smear).add(drawn)
      const isSeen = isOpen({ environment, place }).mul(step(0.7, distance))
      far.assign(width.div(drawn).min(1).mul(smoothstep(box.x * 0.5, box.x * 0.35, distance)))
      const corner = aside.mul(positionGeometry.x).mul(drawn).add(along.mul(positionGeometry.y).mul(long)).mul(isSeen)
      return place.add(sway).add(corner)
    })()
    const round = smoothstep(0.5, 0.25, uv().sub(0.5).length())
    // colours of the finished picture; at night only lamps light what falls
    const night = mix(vec3(0.3, 0.32, 0.37), vec3(0.72, 0.62, 0.5), lamps.min(1))
    material.colorNode = mix(night, vec3(0.95, 0.96, 0.98), daylight)
    const solid = getViewPosition(screenUV, depth.sample(screenUV).r, uniform(camera.projectionMatrixInverse)).z
    const isInFront = step(solid, positionView.z)
    material.opacityNode = round.mul(0.95).mul(far).mul(isInFront)
    return material
  }
}
