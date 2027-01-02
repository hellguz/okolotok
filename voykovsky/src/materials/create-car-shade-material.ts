import { MeshBasicNodeMaterial } from 'three/webgpu'
import { attribute, Fn, length, max, min, positionGeometry, positionLocal, positionPrevious, smoothstep, uniform, vec2 } from 'three/tsl'
import { carShadeSize } from './car-shade-size'

/** Daylight missing below a car, laid on the ground as a soft dark patch; extent holds the half length and half width of the body */
export function createCarShadeMaterial() {
  const [reach, fades, dark] = [uniform(0).onRenderUpdate(() => carShadeSize().reach), uniform(0).onRenderUpdate(() => carShadeSize().fades), uniform(0).onRenderUpdate(() => carShadeSize().dark)]
  const material = new MeshBasicNodeMaterial({ color: '#000000', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })
  const extent = attribute<'vec2'>('extent', 'vec2')
  const corner = 0.45
  const p = vec2(positionGeometry.x, positionGeometry.z).mul(extent.add(reach)).abs().sub(extent.sub(corner))
  const distance = length(max(p, 0)).add(min(max(p.x, p.y), 0)).sub(corner)
  material.opacityNode = smoothstep(reach, fades.negate(), distance).mul(dark)
  material.positionNode = settle()
  return material
}

/** The patches never move */
const settle = Fn(() => {
  positionPrevious.assign(positionLocal)
  return positionLocal
})
