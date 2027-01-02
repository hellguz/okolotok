import { DoubleSide, MeshStandardNodeMaterial, type Node } from 'three/webgpu'
import { attribute, cameraViewMatrix, dFdx, dFdy, faceDirection, float, Fn, interleavedGradientNoise, inverseSqrt, mix, normalLocal, positionLocal, positionPrevious, positionView, screenCoordinate, select, texture, uint, uv, varying, varyingProperty, vec3 } from 'three/tsl'
import { markMover } from '../rendering/mark-mover'
import { recordSize, recordStart, type CrowdBuffers } from './crowd-buffers'
import type { PeopleAtlas } from './person-body'
import { placeCorner } from './place-corner'

/** Alpha of the atlas below which nothing is there, between cut out (0) and there (0.5 and more) */
const cutOut = 0.25
/** The own colour of a person is painted into the atlas over this grey, so that folds darken it and light threads brighten it */
const painted = 0.25
/** Levels with folds and knitting, and roughness of the others */
const levelsWithRelief = 2
const farRoughness = 0.88

/** Draws the people of one mesh level, whatever body they have, where the bones of the storage buffer put them. The attribute entry of a mesh says which of the lists is its own */
export function createCrowdMaterial({ buffers, atlas, level }: { buffers: CrowdBuffers; atlas: PeopleAtlas; level: number }) {
  const material = new MeshStandardNodeMaterial()
  material.name = `people ${level}`
  material.side = DoubleSide
  const people = buffers.peopleNode
  const entry = people.element(uint(attribute<'float'>('entry')))
  const record = uint(entry.x).mul(recordSize).add(recordStart)
  const part = attribute<'float'>('part')
  const normal = varyingProperty('vec3', 'personNormal')
  material.positionNode = Fn(() => {
    const [root, rootBefore, size] = [0, 1, 2].map((group) => people.element(record.add(group)).toVar())
    // stout people fill their coat and trousers more, but not hands and head
    const isCloth = part.greaterThan(0.5).and(part.lessThan(2.5))
    const local = positionLocal.add(normalLocal.mul(select(isCloth, size.y, 0))).mul(size.x).toVar()
    const now = placeCorner({ buffers, level, first: uint(size.z), local, root })
    normal.assign(now.normal)
    positionPrevious.assign(placeCorner({ buffers, level, first: uint(size.w), local, root: rootBefore }).place)
    return now.place
  })()
  const paint = texture(atlas.colour, uv()).toVar()
  const share = paint.a.mul(2).sub(1).clamp()
  const gain = varying(pickGain({ part, colours: people.element(record.add(3)), hat: people.element(record.add(7)).w }))
  material.colorNode = paint.rgb.mul(mix(vec3(1), gain, share))
  const smooth = cameraViewMatrix.transformDirection(normal.normalize()).normalize().mul(faceDirection)
  const relief = level < levelsWithRelief ? texture(atlas.relief, uv()).toVar() : undefined
  material.normalNode = relief ? bend({ normal: smooth.toVar(), relief }) : smooth
  material.roughnessNode = relief ? relief.b : float(farRoughness)
  material.metalnessNode = float(0)
  // two levels that change over share the pixels between them
  const fade = varying(entry.y)
  const grain = interleavedGradientNoise(screenCoordinate.xy)
  material.maskNode = paint.a.greaterThan(cutOut).and(fade.greaterThanEqual(0).select(grain.lessThan(fade.add(0.0001)), grain.greaterThanEqual(fade.negate())))
  material.mrtNode = markMover()
  return material
}

/** How much brighter than the painted grey the own colour of a part is */
function pickGain({ part, colours, hat }: { part: Node<'float'>; colours: Node<'vec4'>; hat: Node<'float'> }) {
  const packed = select(part.lessThan(1.5), colours.x, select(part.lessThan(2.5), colours.y, select(part.lessThan(3.5), colours.z, select(part.lessThan(4.5), hat, colours.w))))
  return select(part.lessThan(0.5), vec3(1), unpack(packed).div(painted))
}

/** A colour of 24 bits as light */
function unpack(packed: Node<'float'>) {
  const whole = uint(packed)
  const parts = vec3(whole.shiftRight(uint(16)).toFloat(), whole.shiftRight(uint(8)).bitAnd(uint(255)).toFloat(), whole.bitAnd(uint(255)).toFloat())
  return parts.div(255).pow(vec3(2.2))
}

/** Lays the relief of the atlas onto a normal that faces the viewer. As three.js does without tangents; its own normal map would read the normal before the bones have turned it */
function bend({ normal, relief }: { normal: Node<'vec3'>; relief: Node<'vec4'> }) {
  const x = relief.x.mul(2).sub(1)
  // the atlas counts rows downwards
  const y = relief.y.mul(2).sub(1).negate()
  const z = float(1).sub(x.mul(x)).sub(y.mul(y)).max(0).sqrt()
  const [acrossView, downView] = [dFdx(positionView), dFdy(positionView)]
  const [acrossAtlas, downAtlas] = [dFdx(uv()), dFdy(uv())]
  const [first, second] = [downView.cross(normal).toVar(), normal.cross(acrossView).toVar()]
  const tangent = first.mul(acrossAtlas.x).add(second.mul(downAtlas.x)).toVar()
  const bitangent = first.mul(acrossAtlas.y).add(second.mul(downAtlas.y)).toVar()
  const scale = inverseSqrt(tangent.dot(tangent).max(bitangent.dot(bitangent)).max(1e-20))
  return tangent.mul(x.mul(scale)).add(bitangent.mul(y.mul(scale))).add(normal.mul(z)).normalize()
}
