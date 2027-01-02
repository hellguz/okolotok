import { MeshBasicNodeMaterial } from 'three/webgpu'
import { attribute, Fn, positionGeometry, positionLocal, positionPrevious, vec3 } from 'three/tsl'

/** Daylight missing at the feet of people. spot holds the place and how dark it is, turn the way the patch points and half its length and width */
export function createPeopleShadeMaterial() {
  const material = new MeshBasicNodeMaterial({ color: '#000000', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })
  const across = positionGeometry.xz
  material.opacityNode = across.dot(across).oneMinus().max(0).pow2().mul(attribute<'vec4'>('spot', 'vec4').w)
  material.positionNode = lay()
  return material
}

/** Where a foot carries the patch stands still, and a step is too short to matter */
const lay = Fn(() => {
  const [spot, turn] = [attribute<'vec4'>('spot', 'vec4'), attribute<'vec4'>('turn', 'vec4')]
  const [along, aside] = [positionGeometry.z.mul(turn.z), positionGeometry.x.mul(turn.w)]
  const place = spot.xyz.add(vec3(turn.x.mul(along).add(turn.y.mul(aside)), 0, turn.y.mul(along).sub(turn.x.mul(aside)))).toVar()
  positionLocal.assign(place)
  positionPrevious.assign(place)
  return place
})
