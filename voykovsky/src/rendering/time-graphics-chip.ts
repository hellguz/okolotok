import { BufferAttribute, BufferGeometry, GPUTimer, HalfFloatType, Mesh, NodeMaterial, PerspectiveCamera, QuadMesh, RenderTarget, Scene, type WebGPURenderer } from 'three/webgpu'
import { Fn, mx_noise_float, uv, vec3, vec4, vertexIndex } from 'three/tsl'

const [size, noises, triangles, repeats] = [1024, 10, 500000, 12]

/** Time in milliseconds that the graphics chip needs for a small fixed load of noisy pixels and tiny triangles; undefined where it cannot be timed */
export async function timeGraphicsChip(renderer: WebGPURenderer) {
  const target = new RenderTarget(size, size, { type: HalfFloatType, depthBuffer: true })
  const [noise, plain] = [createNoise(), createPlain()]
  const pixels = new QuadMesh(noise)
  const scene = new Scene()
  const specks = createSpecks(plain)
  scene.add(specks)
  const camera = new PerspectiveCamera()
  const timer = new GPUTimer(renderer)
  const times: number[] = []
  // a resting chip first has to speed up, and other programs may disturb, so the fastest one counts
  for (let i = 0; i < repeats; i++) {
    timer.begin()
    renderer.setRenderTarget(target)
    pixels.render(renderer)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    const measurement = timer.end()
    renderer.backend.resolveTimestamps()
    const result = await measurement
    if (!result) break
    times.push(result.delta)
  }
  target.dispose()
  noise.dispose()
  plain.dispose()
  specks.geometry.dispose()
  return times.length > 0 ? Math.min(...times) : undefined
}

function createNoise() {
  const material = new NodeMaterial()
  const layers = Array.from({ length: noises }, (_, i) => mx_noise_float(vec3(uv().mul(40 + i * 7), i)))
  material.fragmentNode = vec4(vec3(layers.reduce((sum, layer) => sum.add(layer))), 1)
  return material
}

function createPlain() {
  const material = new NodeMaterial()
  material.vertexNode = placeCorner()
  material.fragmentNode = vec4(1)
  return material
}

/** Triangles of about a pixel, like those of leaves and grass */
function createSpecks(material: NodeMaterial) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(triangles * 9), 3))
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  return mesh
}

const placeCorner = Fn(() => {
  const triangle = vertexIndex.div(3)
  const corner = vertexIndex.mod(3)
  const x = triangle.mod(1000).toFloat().add(corner.equal(1).select(1, 0)).div(500).sub(1)
  const y = triangle.div(1000).toFloat().mul(2).add(corner.equal(2).select(2, 0)).div(500).sub(1)
  return vec4(x, y, 0.5, 1)
})
