import { LightingModel, PhysicalLightingModel, type LightingModelReflectedLight, type Node, type NodeBuilder } from 'three/webgpu'
import { diffuseColor, exp2, normalView, positionViewDirection, roughness, smoothstep, specularColor, specularF90, vec4 } from 'three/tsl'
import { config } from '../config'
import { findIrradiance } from '../rendering/find-irradiance'
import { StreetLampsNode } from '../rendering/street-lamps-node'

type DirectLight = Parameters<PhysicalLightingModel['direct']>[0]

/** What three.js gathers for one pixel */
interface SkyContext { ambientOcclusion: Node<'float'>; reflectedLight: LightingModelReflectedLight }

/** Colours of a leaf on its two sides */
interface LeafColours { reflected: Node<'vec3'>; through: Node<'vec3'> }

/** crown is the way out of the crown, reach the light that gets in from outside, away the light left on the far side */
interface Lamplit extends LeafColours { crown: Node<'vec3'>; reach: Node<'float'>; away: number }

/** crown is the way out of the crown, light the share of the sky that gets in, reach the sunlight that does without deep shade */
interface Sunlit extends LeafColours { crown: Node<'vec3'>; light: Node<'float'>; reach: Node<'float'> }

/** Thin leaves: in the sun, the side seen either reflects the light or glows with what comes through from the other side */
export class LeafLightingModel extends PhysicalLightingModel {
  private normal: Node<'vec3'>
  private sunlit: Sunlit
  private lamplit: Lamplit
  private gloss: Node<'float'>
  /** Whether the sky light is worked out here with less work, see config.treeCost.leavesSkipWalls */
  private isSimple: boolean

  constructor({ normal, sunlit, lamplit, gloss, isSimple }: { normal: Node<'vec3'>; sunlit: Sunlit; lamplit: Lamplit; gloss: Node<'float'>; isSimple: boolean }) {
    super()
    this.normal = normal
    this.sunlit = sunlit
    this.lamplit = lamplit
    this.gloss = gloss
    this.isSimple = isSimple
  }

  start(builder: NodeBuilder) {
    if (this.isSimple) LightingModel.prototype.start.call(this, builder)
    else super.start(builder)
  }

  indirect(builder: NodeBuilder) {
    const light = this.isSimple ? findIrradiance(builder) : undefined
    if (!light) return super.indirect(builder)
    // the typings leave the context open
    const { ambientOcclusion, reflectedLight } = builder.context as SkyContext
    const mirrored = specularColor.mul(mirrorShare().x).add(specularF90.mul(mirrorShare().y)).toVar()
    const colour = diffuseColor.rgb.mul(bounceInside({ open: ambientOcclusion, colour: diffuseColor.rgb })).mul(mirrored.oneMinus())
    const sky = light.toVar()
    toVector(reflectedLight.indirectDiffuse).addAssign(sky.mul(colour))
    toVector(reflectedLight.indirectSpecular).addAssign(sky.mul(mirrored).mul(ambientOcclusion))
  }

  direct({ lightDirection, lightColor, lightNode, reflectedLight }: DirectLight) {
    const isLamp = lightNode instanceof StreetLampsNode
    const { reflected, through } = isLamp ? this.lamplit : this.sunlit
    const towards = toVector(lightDirection)
    const light = toVector(lightColor).mul(isLamp ? this.shadeFromLamp(towards) : this.shadeFromSun(towards)).toVar()
    const facing = this.normal.dot(towards).toVar()
    const [front, back] = [facing.max(0), facing.negate().max(0)]
    const colour = reflected.mul(front).add(through.mul(back)).div(Math.PI)
    const glint = this.normal.dot(towards.add(positionViewDirection).normalize()).max(0).pow(18).mul(front).mul(this.gloss)
    toVector(reflectedLight.directDiffuse).addAssign(light.mul(colour))
    toVector(reflectedLight.directSpecular).addAssign(light.mul(glint))
  }

  /** Shadow casters are sparse and let too much sun into the crown and through to its far side */
  private shadeFromSun(towards: Node<'vec3'>) {
    const { crown, light, reach } = this.sunlit
    const { isDeep, sun, farSide, least } = config.crownShade
    if (!isDeep) return reach
    const way = crown.dot(towards).negate().add(0.35).max(0).mul(farSide).add(sun)
    return light.pow(way).mul(1 - least).add(least)
  }

  /** Lamplight has no shadows and has to be kept from the inside and the far side of the crown here */
  private shadeFromLamp(towards: Node<'vec3'>) {
    const { crown, reach, away } = this.lamplit
    return reach.mul(smoothstep(-0.5, 0.7, crown.dot(towards)).mul(1 - away).add(away))
  }
}

/** What three.js reads from a picture for rough surfaces, as a formula by Brian Karis: shares of the least and of the full reflection */
function mirrorShare() {
  const r = roughness.mul(vec4(-1, -0.0275, -0.572, 0.022)).add(vec4(1, 0.0425, 1.04, -0.04)).toVar()
  const flat = r.x.mul(r.x).min(exp2(normalView.dot(positionViewDirection).clamp().mul(-9.28))).mul(r.x).add(r.y).toVar()
  return { x: flat.mul(-1.04).add(r.z), y: flat.mul(1.04).add(r.w).max(0) }
}

/** Bright leaves throw light on into the depth of the crown, so it is less dark there; the same formula as in PhysicalLightingModel, which does not export it */
function bounceInside({ open, colour }: { open: Node<'float'>; colour: Node<'vec3'> }) {
  const a = colour.mul(2.0404).sub(0.3324)
  const b = colour.mul(-4.7951).add(0.6417)
  const c = colour.mul(2.7552).add(0.6903)
  return a.mul(open).add(b).mul(open).add(c).mul(open).max(open)
}

/** The renderer hands over untyped nodes, though light directions and colours are always vectors */
function toVector(node: Node) {
  if (!isVector(node)) throw new Error('Expected a node')
  return node
}

function isVector(node: Node): node is Node<'vec3'> {
  return 'isNode' in node
}
