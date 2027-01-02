import { DoubleSide, MeshStandardNodeMaterial, type Node } from 'three/webgpu'
import { atan, cameraPosition, cameraViewMatrix, float, Fn, hash, If, int, max, mix, positionPrevious, positionWorld, sign, sin, smoothstep, texture, varying, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { config } from '../config'
import { dullSheen } from '../materials/dull-sheen'
import { findRime, rimeColour } from '../materials/find-rime'
import { bendLeaf } from './bend-leaf'
import { findLeafCrust } from './find-leaf-crust'
import { leafTone } from './leaf-tone'

interface LeafMaterialInput {
  environment: Environment
  pose: Parameters<typeof bendLeaf>[0]
  /** Middle of the leaf, now and in the picture before; the lift from the ground is added */
  middle: Node<'vec3'>
  middleBefore?: Node<'vec3'>
}

/** Real curled leaves, coloured like the ones painted on the ground */
export function createFallenLeafMaterial({ environment, pose, middle, middleBefore = middle }: LeafMaterialInput) {
  const material = new MeshStandardNodeMaterial({ side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3 })
  const { wetness } = environment.uniforms
  const leaf = bendLeaf(pose)
  const offset = leaf.place.add(vec3(0, leaf.lift, 0))
  material.positionNode = follow(middle.add(offset), middleBefore.add(offset))
  const spot = varying(leaf.spot)
  const tone = varying(hash(pose.seed.add(61)).mul(0.78))
  const maple = varying(pose.kind.equal(1).select(float(1), float(0)))
  const away = varying(leaf.ring.abs())
  const vein = mix(spot.y.abs(), sin(atan(spot.y, spot.x).mul(3.5)).abs().mul(spot.length()), maple)
  const shade = tone.add(away.pow(3).mul(0.14)).sub(smoothstep(0.05, 0.02, vein).mul(0.1))
  const crust = createCrust({ environment, seed: pose.seed, middle, spot, away, vein }).toVar()
  material.colorNode = mix(leafTone({ environment, tone: shade, maple }), rimeColour, crust)
  material.roughnessNode = mix(mix(float(0.75), float(0.3), wetness), float(0.85), crust)
  const normal = varying(leaf.normal).normalize()
  material.normalNode = cameraViewMatrix.transformDirection(normal.mul(sign(normal.dot(cameraPosition.sub(positionWorld))))).normalize()
  dullSheen({ material, gloss: max(wetness, 0.55) })
  return material
}

interface Crust {
  environment: Environment
  seed: Node<'uint'>
  middle: Node<'vec3'>
  /** Place on the leaf, distance from its middle and from the next vein, in half lengths */
  spot: Node<'vec2'>
  away: Node<'float'>
  vein: Node<'float'>
}

/** Share of white crystals; where frost forms is found per corner, like for blades of grass */
function createCrust({ environment, seed, middle, spot, away, vein }: Crust) {
  const luck = varying(hash(seed.add(67)))
  const { frost } = environment.uniforms
  if (!config.weather.hasSnow) return float(0)
  const rime = varying(Fn(() => {
    const result = float(0).toVar()
    If(frost.greaterThan(0), () => { result.assign(findRime({ environment, place: middle, stray: luck })) })
    return result
  })())
  return Fn(() => {
    const result = float(0).toVar()
    If(rime.greaterThan(0), () => {
      const grain = texture(environment.cover.tile, spot.mul(0.045).add(luck.mul(7))).depth(int(0)).a
      const raised = max(smoothstep(0.78, 1, away), smoothstep(0.06, 0.02, vein).mul(0.7))
      result.assign(findLeafCrust({ raised, luck, grain }).mul(rime))
    })
    return result
  })()
}

const follow = Fn(([now, before]: [Node<'vec3'>, Node<'vec3'>]) => {
  positionPrevious.assign(before)
  return now
})
