import { Mesh, NodeMaterial, PhysicalLightingModel, type MeshStandardNodeMaterial, type Node, type NodeBuilder, type Object3D } from 'three/webgpu'
import { cameraPosition, exp, normalView, output, positionViewDirection, positionWorld, vec4 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { cornersOn, writesNormals } from '../rendering/scene-normals'
import { modelCopies } from './model-copies'
import type { Variable } from './variable'

/** Mirrored light of water seen head on */
const headOn = 0.02

interface Mirror { material: MeshStandardNodeMaterial; share: Node<'float'>; environment: Environment }

/** All materials that can mirror, for mirrorAgain() */
const mirrors: Mirror[] = []

/** Leaves part of the mirrored surroundings of a material to mirror-in-water.ts, which reads from the alpha of the picture how much to add: 1 means nothing, as everything solid has */
export function mirrorScene(mirror: Mirror) {
  if (!config.water.hasMirror || !config.weather.hasWetness) return
  mirrors.push(mirror)
  show(mirror)
}

/** Call after the programs of the scene were told to write normals that they did not write before (rendering/scene-normals.ts), for everything in a scene; programs that are built afterwards mirror, see ScaledPipeline.remake */
export function mirrorAgain(scene: Object3D) {
  mirrors.forEach(show)
  const models = new Set<object>(mirrors.map(({ material }) => material))
  // copies hold the nodes of their model, see model-copies.ts
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return
    for (const material of [object.material].flat()) {
      const model = modelCopies.modelOf(material)
      if (model && models.has(model) && material instanceof NodeMaterial) material.outputNode = model.outputNode
    }
  })
}

function show({ material, share: whole, environment }: Mirror) {
  if (!writesNormals()) {
    material.outputNode = null
    Reflect.deleteProperty(material, 'setupLightingModel')
    return
  }
  // nothing is mirrored while the dark corners are switched off on the running page, as after a start without them
  const share = whole.mul(cornersOn)
  const { haze, weatherHaze, mist } = environment.uniforms
  const distance = positionWorld.sub(cameraPosition).length()
  const away = distance.mul(haze.add(weatherHaze))
  const strength = mirrorStrength(normalView.dot(positionViewDirection).clamp()).mul(share).mul(exp(away.mul(away).add(distance.mul(mist).mul(0.02)).negate()))
  material.outputNode = vec4(output.rgb, strength.oneMinus())
  material.setupLightingModel = () => new WaterLightingModel(share)
}

/** Share of light that level water mirrors, by the cosine between its normal and the view */
export function mirrorStrength(facing: Node<'float'>) {
  return facing.oneMinus().pow(5).mul(1 - headOn).add(headOn)
}

/** Keeps sun and lamps, but takes away the blurred surroundings where the mirrored picture takes their place */
class WaterLightingModel extends PhysicalLightingModel {
  private share: Node<'float'>

  constructor(share: Node<'float'>) {
    super()
    this.share = share
  }

  indirectSpecular(builder: NodeBuilder) {
    const { radiance } = builder.context as { radiance: Variable<'vec3'> }
    radiance.assign(radiance.mul(this.share.oneMinus()))
    super.indirectSpecular(builder)
  }
}
