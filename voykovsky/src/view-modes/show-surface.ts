import { AdditiveBlending, Material, NoToneMapping, SRGBColorSpace, type Node, type NodeBuilder } from 'three/webgpu'
import { diffuseColor, diffuseContribution, float, luminance, max, metalness, min, mix, normalWorld, output, positionView, property, renderOutput, roughness, select, smoothstep, vec3, vec4 } from 'three/tsl'
import { sunlit } from '../rendering/sunlit'
import { drawScanCheck } from './draw-scan-check'
import { isViewMode } from './is-view-mode'
import { numberOf, type ViewMode } from './view-mode-list'

/** Metres at which depth turns black */
const farthest = 200
const plainColour = 0.5
/** Keeps black surfaces from being divided by nothing */
const leastColour = 0.002

interface Input { finished: Node<'vec4'>; builder: NodeBuilder; mode: Node<'float'>; share: Node<'float'> }

/** What a surface writes in the debug views in place of its finished colour. All views are in one shader, so that only the first choice compiles; lit ones give light, the others the colour on the screen */
export function showSurface({ finished, builder, mode, share }: Input): Node<'vec4'> {
  const { material } = builder
  // shadow maps are drawn by the same renderer
  if (!(material instanceof Material) || Reflect.get(material, 'isShadowPassMaterial') === true) return finished
  const shown = findShown({ finished, builder, material, mode, share })
  // for materials with outputs of their own, such as leaves, three.js writes this variable and not what is returned here
  if (Reflect.get(material, 'mrtNode')) output.assign(shown)
  return shown
}

function findShown({ finished, builder, material, mode, share }: Input & { material: Material }): Node<'vec4'> {
  const { object, geometry } = builder
  const isLit = Reflect.get(material, 'isMeshStandardNodeMaterial') === true
  // pools of light and painted shade are part of the light, not surfaces
  if (!isLit && (material.transparent || material.blending === AdditiveBlending)) return vec4(0)
  const own = renderOutput(vec4(diffuseColor.rgb, 1), NoToneMapping, SRGBColorSpace).rgb
  const light = isLit ? findLight() : vec3(1)
  const distance = positionView.length()
  const { chess, fit } = drawScanCheck({ material, share })
  const views: Partial<Record<ViewMode, Node<'vec3'>>> = {
    plain: light.mul(plainColour),
    textures: own,
    light,
    normals: geometry?.hasAttribute('normal') ? normalWorld.mul(0.5).add(0.5) : vec3(0.5),
    depth: vec3(distance.add(1).log2().div(Math.log2(farthest + 1)).oneMinus().clamp()),
    occlusion: vec3(1),
    roughness: vec3(isLit ? roughness : float(1)),
    shadows: vec3(isLit && object.receiveShadow ? sunlit : float(1)),
    chess,
    fit,
  }
  const shown = Object.entries(views).reduce<Node<'vec3'>>((other, [name, view]) => (isViewMode(name) ? select(mode.equal(numberOf(name)), view, other) : other), vec3(0))
  // three.js leaves out lights that nothing reads, and with them the shares of the light used above
  const asked = isLit ? min(output.r, 0) : float(0)
  return vec4(shown.add(asked).max(0), material.transparent ? finished.a : float(1))
}

/** Light that a white surface in this place would send back. Metals mirror it in their own colour, so of theirs only the brightness counts */
function findLight() {
  const [scattered, mirrored] = [property('vec3', 'totalDiffuse'), property('vec3', 'totalSpecular')]
  const sent = scattered.add(mirrored.mul(metalness))
  const own = diffuseContribution.add(diffuseColor.rgb.mul(metalness))
  const bright = vec3(luminance(sent).div(max(luminance(own), leastColour)))
  return mix(sent.div(max(own, leastColour)), bright, smoothstep(0, 0.2, metalness))
}
