import { Color, DirectionalLight, NoToneMapping, PerspectiveCamera, RenderPipeline, Scene, SRGBColorSpace, Vector3, type Group, type WebGPURenderer } from 'three/webgpu'
import { luminance, mix, normalWorld, pass, renderOutput, uniform, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { needsDepth } from '../looks/needs-depth'
import { readLook } from '../looks/read-look'
import { CachedShadowNode } from '../rendering/cached-shadow-node'
import { developPhoto } from '../rendering/develop-photo'
import { floorHeight } from '../world/floor-height'
import type { Area } from '../world/area'
import { FlatCamera } from './flat-camera'
import { addPreviewLook } from './add-preview-look'
import type { Circle } from './is-near'
import type { LazyTextures } from './lazy-textures'

/** Position in metres, height above sea level or the ground, angles in degrees; flat pictures have no perspective and show width times height metres. focus is where detail is finest, by default the eye */
export interface View { circle: Circle; place: [number, number, number]; isAboveGround: boolean; heading: number; pitch: number; fov: number; flat?: { width: number; height: number; depth: number }; focus?: [number, number, number]; size: [number, number] }

interface Subject { group: Group; area: Area; update: (options: { nearby: PerspectiveCamera; eye: PerspectiveCamera; isFlat: boolean }) => void }

const radians = Math.PI / 180
/** Light of a clear sky and of the ground below, as shares of the sunlight; close to what the app measures at the default hour */
const skyShare = new Vector3(0.042, 0.06, 0.098)
const groundShare = new Vector3(0.03, 0.031, 0.029)
const skyColour = new Color('#9db9d6')

/** Draws one place after the other with sun, plain sky light and one shadow map */
export class PreviewPicture {
  private readonly renderer: WebGPURenderer
  private readonly textures: LazyTextures
  private readonly environment: Environment
  private readonly scene = new Scene()
  private readonly sun = new DirectionalLight()
  private readonly shadows: CachedShadowNode
  private readonly scenePass
  private readonly pipeline: RenderPipeline
  private readonly look: ReturnType<typeof addPreviewLook>
  private readonly eye = new PerspectiveCamera()
  private readonly nearby = new PerspectiveCamera()

  constructor({ renderer, environment, textures }: { renderer: WebGPURenderer; environment: Environment; textures: LazyTextures }) {
    this.renderer = renderer
    this.textures = textures
    this.environment = environment
    const { sunLight, sunDirection, settings, uniforms } = environment
    if (sunDirection.y < 0.05) throw new Error('Previews have daylight only; use --full for the night')
    this.sun.color.copy(sunLight)
    this.sun.position.copy(sunDirection)
    this.sun.castShadow = true
    const { reaches, mapSizes } = config.shadow
    this.shadows = new CachedShadowNode({ sun: this.sun, environment, reaches, mapSizes })
    this.shadows.soften(settings.shadowSoftness)
    this.shadows.turn(sunDirection)
    this.sun.shadow.shadowNode = this.shadows
    const [sky, ground] = [skyShare, groundShare].map((share) => share.clone().multiply(new Vector3().setFromColor(sunLight)))
    this.scene.environmentNode = mix(vec3(ground), vec3(sky), normalWorld.y.mul(0.5).add(0.5))
    this.scene.background = skyColour
    this.scene.add(this.sun, this.sun.target)
    this.scenePass = pass(this.scene, this.eye, { samples: needsDepth(readLook()) ? 0 : 4 })
    this.pipeline = new RenderPipeline(renderer)
    this.pipeline.outputColorTransform = false
    // the grade of src/rendering/create-pipeline.ts
    const photo = renderOutput(vec4(developPhoto(this.scenePass.rgb.mul(uniform(config.adaptation.exposure * settings.exposure))), 1), NoToneMapping, SRGBColorSpace)
    const steep = photo.rgb.mul(photo.rgb).mul(photo.rgb.mul(-2).add(3))
    const curved = mix(photo.rgb, steep, uniforms.contrast.sub(1).mul(2)).clamp()
    this.look = addPreviewLook({ picture: vec4(mix(vec3(luminance(curved)), curved, uniforms.saturation).clamp(), 1), scenePass: this.scenePass, camera: this.eye, elevation: environment.elevation })
    this.pipeline.outputNode = this.look.node
  }

  /** The finished picture as a data address */
  async draw({ place, view, size: [width, height] }: { place: Subject; view: View; size: [number, number] }) {
    const { circle, flat, focus } = view
    if (flat && needsDepth(readLook())) throw new Error('Smoke and silk need a view with perspective')
    this.renderer.setSize(width, height)
    this.scene.add(place.group)
    const [x, y, z] = view.place
    this.eye.position.set(x, view.isAboveGround ? floorHeight({ area: place.area, x, z }) + y : y, z)
    this.eye.rotation.set(view.pitch * radians, -view.heading * radians, 0, 'YXZ')
    Object.assign(this.eye, { fov: flat ? 130 : view.fov, aspect: width / height, near: 0.1, far: 2000 })
    this.eye.updateProjectionMatrix()
    this.eye.updateMatrixWorld()
    this.nearby.copy(this.eye)
    if (focus) this.nearby.position.set(...focus)
    place.update({ nearby: this.nearby, eye: this.eye, isFlat: flat !== undefined })
    this.scenePass.camera = flat ? new FlatCamera(flat) : this.eye
    this.scenePass.camera.position.copy(this.eye.position)
    this.scenePass.camera.quaternion.copy(this.eye.quaternion)
    this.scenePass.camera.updateMatrixWorld()
    // draws the shadows of this subject afresh, also where the last one stood
    this.shadows.turn(this.environment.sunDirection)
    this.shadows.follow(new Vector3(circle[0], floorHeight({ area: place.area, x: circle[0], z: circle[1] }), circle[1]))
    this.environment.update()
    this.look.update()
    this.pipeline.render()
    performance.mark('drawn')
    // the first picture shows which scans are needed
    if (await this.textures.fill(this.renderer)) this.pipeline.render()
    const picture = this.renderer.domElement.toDataURL('image/png')
    performance.mark('read')
    place.group.removeFromParent()
    return picture
  }
}
