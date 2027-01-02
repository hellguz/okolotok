import { LightingModel, PhysicalLightingModel, type LightingModelReflectedLight, type Node, type NodeBuilder } from 'three/webgpu'
import { diffuseColor, normalView } from 'three/tsl'

type DirectLight = Parameters<LightingModel['direct']>[0]

/** What three.js gathers for one pixel */
interface SkyContext { reflectedLight: LightingModelReflectedLight }

/** Share of the light that dull wood mirrors */
const mirrored = 0.015

/** Dull twigs too thin to show any reflection: the same light as from three.js for full roughness, with the light of the surroundings worked out once per corner */
export class TwigLightingModel extends PhysicalLightingModel {
  private surroundings: Node<'vec3'>

  constructor(surroundings: Node<'vec3'>) {
    super()
    this.surroundings = surroundings
  }

  /** Without the picture that three.js reads for mirrored light */
  start(builder: NodeBuilder) {
    LightingModel.prototype.start.call(this, builder)
  }

  direct({ lightDirection, lightColor, reflectedLight }: DirectLight) {
    const facing = normalView.dot(toVector(lightDirection)).clamp()
    toVector(reflectedLight.directDiffuse).addAssign(toVector(lightColor).mul(facing).mul(findReflected()).div(Math.PI))
  }

  indirect(builder: NodeBuilder) {
    // the typings leave the context open
    const { reflectedLight } = builder.context as SkyContext
    toVector(reflectedLight.indirectDiffuse).addAssign(this.surroundings.mul(findReflected()))
  }
}

function findReflected() {
  return diffuseColor.rgb.mul(1 - mirrored).add(mirrored)
}

function toVector(node: Node) {
  if (!isVector(node)) throw new Error('Expected a node')
  return node
}

function isVector(node: Node): node is Node<'vec3'> {
  return 'isNode' in node
}
