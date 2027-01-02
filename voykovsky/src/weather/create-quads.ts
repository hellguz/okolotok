import { InstancedBufferAttribute, InstancedBufferGeometry, PlaneGeometry } from 'three/webgpu'

/** Squares of one metre for the graphics chip to place, each with four numbers of its own in the attribute seed */
export function createQuads(seeds: Float32Array) {
  const geometry = new InstancedBufferGeometry()
  const plane = new PlaneGeometry(1, 1)
  geometry.setIndex(plane.index)
  for (const name of ['position', 'normal', 'uv']) geometry.setAttribute(name, plane.getAttribute(name))
  geometry.setAttribute('seed', new InstancedBufferAttribute(seeds, 4))
  geometry.instanceCount = seeds.length / 4
  return geometry
}
