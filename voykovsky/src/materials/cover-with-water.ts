import type { MeshStandardNodeMaterial, Node } from 'three/webgpu'
import { cameraViewMatrix, float, Fn, If, materialRoughness, max, mix, normalView, positionWorld, smoothstep, vec3, vec4 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { findWater } from '../weather/find-water'
import { isOpen } from '../weather/is-open'
import { readWaterFlow } from '../weather/read-water-map'
import { findIce } from './find-ice'
import { iceLook } from './ice-look'
import { mirrorScene } from './mirror-scene'
import { waterLook } from './water-look'
import { waterWaves } from './water-waves'

/** Lets the water of the road rise over things that stand or lie in it, up to the same level line; lift is their height above the road in metres. Call after coverSurface() */
export function coverWithWater({ material, lift, environment }: { material: MeshStandardNodeMaterial; lift: Node<'float'>; environment: Environment }) {
  const { colorNode, roughnessNode, normalNode } = material
  if (!isVector(colorNode)) throw new Error('Only materials with a colour of their own can stand in water')
  const { puddles, flood, rain, snowCover, ice } = environment.uniforms
  const at = positionWorld.xz
  // share, slope along x and z, depth
  const water = Fn(() => {
    const result = vec4(0).toVar()
    If(puddles.add(flood).add(rain).greaterThan(0).and(lift.lessThan(0.16)), () => {
      const { depth, streaming } = findWater({ environment, at, isRoad: float(1) })
      const above = depth.sub(lift).toVar()
      const share = smoothstep(-0.0015, 0.003, above).mul(max(isOpen({ environment, place: positionWorld }), smoothstep(0, 0.03, flood))).mul(snowCover.oneMinus()).toVar()
      If(share.greaterThan(0), () => {
        const waves = waterWaves({ at, environment, way: readWaterFlow({ environment, at }).xy, streaming, depth: above })
        result.assign(vec4(share, waves.xy, above.max(0)))
      })
    })
    return result
  })().toVar()
  const dirt = readDirt({ environment, share: water.x })
  const frozen = Fn(() => {
    const result = vec4(0).toVar()
    If(ice.greaterThan(0).and(water.x.greaterThan(0)), () => { result.assign(findIce({ environment, at, depth: water.w })) })
    return result
  })().toVar()
  const look = iceLook({ colour: waterLook({ colour: vec3(colorNode).mul(0.7), depth: water.w, dirt }), frozen: frozen.x, white: frozen.y })
  const seen = mix(vec3(colorNode), look.colour, water.x)
  material.colorNode = material.alphaTest > 0 ? vec4(seen, isColour(colorNode) ? vec4(colorNode).a : 1) : seen
  material.roughnessNode = mix(isNumber(roughnessNode) ? roughnessNode : materialRoughness, look.rough, water.x)
  const slope = mix(water.yz, frozen.zw, frozen.x)
  const level = cameraViewMatrix.transformDirection(vec3(slope.x, 1, slope.y).normalize())
  material.normalNode = mix(isVector(normalNode) ? vec3(normalNode) : normalView, level, water.x).normalize()
  mirrorScene({ material, share: water.x.mul(look.mirrors), environment })
}

function readDirt({ environment, share }: { environment: Environment; share: Node<'float'> }) {
  return Fn(() => {
    const dirt = float(0).toVar()
    If(share.greaterThan(0), () => { dirt.assign(readWaterFlow({ environment, at: positionWorld.xz }).z.mul(environment.uniforms.mud)) })
    return dirt
  })().toVar()
}

/** The library leaves open what a slot of a material holds */
function isNumber(node: Node | null): node is Node<'float'> {
  return node !== null
}

function isColour(node: Node | null): node is Node<'vec4'> {
  return node !== null
}

function isVector(node: Node | null): node is Node<'vec3'> {
  return node !== null
}
