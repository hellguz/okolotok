import { CylinderGeometry, DirectionalLight, DoubleSide, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, Scene, SRGBColorSpace, Texture, WebGLRenderer } from 'three'
import type { ScreenSize } from '../messages'
import type { TownData } from '../town-data'
import { createStudio } from './create-studio'
import { Town } from './town'

/** Radius of the ground in the units of this scene, whatever the size of the area; the plate is a little wider */
const radius = 374
const [fov, ringSides, shadowReach] = [26, 200, 400]
/** Seconds between two shadow maps while the town grows, for the rise of the plate, and for the evening to come and go */
const [shadowEvery, riseTime, duskTime] = [0.1, 0.7, 0.5]
/** Between these steps the light goes down so that windows and lamps show */
const evening = [3.1, 4.3]

/** The white model of the district on its plate; it grows with the steps of the start */
export class PlateScene {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(fov, 1, 1, 4000)
  private town: Town
  private sun: DirectionalLight
  private ring: Mesh
  private size: ScreenSize
  private isStill: boolean
  private dusk = 0
  private risen = 0
  private shadowAge = Infinity
  private grownTo = -1

  constructor({ canvas, data, ground, white, size, isSmall, isStill }: { canvas: OffscreenCanvas; data: TownData; ground: ImageBitmap; white: ImageBitmap; size: ScreenSize; isSmall: boolean; isStill: boolean }) {
    this.isStill = isStill
    this.size = size
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
    this.renderer.toneMapping = NeutralToneMapping
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false
    this.town = new Town({ data, ground: createPicture(ground), white: createPicture(white) })
    this.town.scale.setScalar(radius / data.radius)
    this.sun = createSun(isSmall ? 1024 : 2048)
    this.ring = new Mesh(new CylinderGeometry(radius + 17, radius + 16.4, 7, ringSides, 1, true).translate(0, -13, 0), new MeshBasicMaterial({ color: '#f3b562', side: DoubleSide }))
    const plate = new Mesh(new CylinderGeometry(radius + 16, radius + 8, 20, 160).translate(0, -18, 0), new MeshStandardMaterial({ color: '#b9b4aa', roughness: 0.5 }))
    plate.receiveShadow = true
    this.scene.environment = createStudio(this.renderer)
    this.scene.add(this.sun, plate, this.ring, this.town)
    this.resize(size)
  }

  resize(size: ScreenSize) {
    this.size = size
    this.renderer.setPixelRatio(size.pixelRatio)
    this.renderer.setSize(size.width, size.height, false)
  }

  /** at: number of steps done, total: share of the whole start, passed: seconds since the last picture */
  draw({ at, total, angle, passed }: { at: number; total: number; angle: number; passed: number }) {
    const evenings = at > evening[0] && at < evening[1] ? 1 : 0
    this.dusk = this.isStill ? evenings : MathUtils.damp(this.dusk, evenings, 3 / duskTime, passed)
    this.risen = this.isStill ? 1 : Math.min(this.risen + passed / riseTime, 1)
    this.town.set({
      houses: findPart({ at, step: 1 }), ground: findPart({ at, step: 2 }), lamps: findPart({ at, step: 3 }), cars: findPart({ at, step: 4 }), trees: findPart({ at, step: 5 }),
      lawn: MathUtils.smoothstep(at, 6, 7), colour: MathUtils.smoothstep(at, 7, 8), glow: this.dusk,
    })
    this.scene.environmentIntensity = MathUtils.lerp(0.36, 0.14, this.dusk)
    this.sun.intensity = MathUtils.lerp(2.3, 0.35, this.dusk)
    this.ring.geometry.setDrawRange(0, Math.floor(total * ringSides) * 6)
    this.scene.scale.setScalar(1 - (1 - this.risen) ** 3)
    this.updateShadow({ at, passed })
    this.placeCamera({ angle, pitch: MathUtils.lerp(0.62, 0.5, MathUtils.smoothstep(total, 0, 1)) })
    this.renderer.render(this.scene, this.camera)
  }

  /** Gives the memory of the graphics chip back at once */
  dispose() {
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }

  /** The shadows only change while something grows */
  private updateShadow({ at, passed }: { at: number; passed: number }) {
    this.shadowAge += passed
    const grown = MathUtils.clamp(at, 1, 6)
    if (this.risen < 1) this.grownTo = -1
    if (grown === this.grownTo || (this.shadowAge < shadowEvery && grown < 6)) return
    this.grownTo = grown
    this.shadowAge = 0
    this.renderer.shadowMap.needsUpdate = true
  }

  private placeCamera({ angle, pitch }: { angle: number; pitch: number }) {
    const { width, height, pixelRatio } = this.size
    const isTall = width < height * 1.05
    const slope = Math.tan(MathUtils.degToRad(fov / 2))
    const across = slope * width / height * (isTall ? 0.98 : 0.66)
    const distance = Math.max(400 / across, 400 / slope * 0.8)
    this.camera.position.set(Math.cos(angle) * Math.cos(pitch), Math.sin(pitch), Math.sin(angle) * Math.cos(pitch)).multiplyScalar(distance)
    this.camera.near = Math.max(distance - 700, 1)
    this.camera.far = distance + 1600
    this.camera.aspect = width / height
    this.camera.lookAt(0, 0, 0)
    // the words have the top left corner, so the plate moves aside
    const [right, down] = isTall ? [0, 0.13] : [0.16, height < 500 ? 0 : 0.03]
    this.camera.setViewOffset(width, height, -right * width, -down * height, width, height)
    this.town.setGlowSize(height * pixelRatio / 2 / slope)
  }
}

function findPart({ at, step }: { at: number; step: number }) {
  return MathUtils.clamp(at - step, 0, 1)
}

function createPicture(image: ImageBitmap) {
  const picture = new Texture(image)
  picture.flipY = false
  picture.anisotropy = 4
  picture.colorSpace = SRGBColorSpace
  picture.needsUpdate = true
  return picture
}

function createSun(size: number) {
  const sun = new DirectionalLight('#fff1dc', 2.6)
  sun.position.set(-620, 640, 330)
  sun.castShadow = true
  sun.shadow.mapSize.set(size, size)
  Object.assign(sun.shadow.camera, { left: -shadowReach, right: shadowReach, top: shadowReach, bottom: -shadowReach, near: 1, far: shadowReach * 6 })
  sun.shadow.normalBias = shadowReach / size * 2.2
  sun.shadow.radius = 5
  return sun
}
