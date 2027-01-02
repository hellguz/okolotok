import { Vector2, type WebGPURenderer } from 'three/webgpu'

const limits = ['maxTextureDimension2D', 'maxTextureArrayLayers', 'maxSampledTexturesPerShaderStage', 'maxSamplersPerShaderStage', 'maxStorageBuffersPerShaderStage', 'maxColorAttachments', 'maxColorAttachmentBytesPerSample', 'maxBindGroups', 'maxBufferSize', 'maxStorageBufferBindingSize', 'maxInterStageShaderVariables']
const megabyte = 1024 ** 2
/** Entries in the list of what holds most memory */
const most = 12

/** What the graphics chip offers and what the scene holds on it, as lines of a report. Nothing that tells one phone of a model from another */
export function describeDevice({ renderer, chip }: { renderer: WebGPURenderer; chip: string }) {
  const { backend } = renderer
  const device = 'device' in backend && backend.device instanceof GPUDevice ? backend.device : undefined
  const drawn = renderer.getDrawingBufferSize(new Vector2())
  return [
    `chip ${chip} · ${navigator.hardwareConcurrency} threads · screen ${innerWidth}x${innerHeight} points, ${devicePixelRatio.toFixed(2)} pixels per point, used ${renderer.getPixelRatio().toFixed(2)}: ${drawn.x}x${drawn.y} · canvas ${navigator.gpu.getPreferredCanvasFormat()} · isolated ${crossOriginIsolated}`,
    `features ${device ? [...device.features].sort().join(' ') : 'unknown'}`,
    `limits ${device ? limits.map((name) => `${name.replace('max', '')} ${Reflect.get(device.limits, name)}`).join(', ') : 'unknown'}`,
    `memory by three.js ${Object.entries(renderer.info.memory).filter(([, value]) => typeof value === 'number' && value > 0).map(([name, value]) => (name.endsWith('Size') || name === 'total' ? `${name} ${Math.round(value / megabyte)} MB` : `${name} ${value}`)).join(', ')}`,
    `largest on the chip, count x MB each: ${listLargest(renderer)}`,
  ]
}

/** Textures and buffers of the same kind, name and size count as one entry; the dozen entries that hold most */
function listLargest(renderer: WebGPURenderer) {
  const groups = new Map<string, { count: number; size: number }>()
  for (const { type, name, size } of renderer.info.resources) {
    const key = `${type}${name ? ` ${name}` : ''}`
    const group = groups.get(`${key} ${size}`) ?? { count: 0, size }
    group.count++
    groups.set(`${key} ${size}`, group)
  }
  return [...groups].sort(([, a], [, b]) => b.count * b.size - a.count * a.size).slice(0, most).map(([key, { count, size }]) => `${key.slice(0, key.lastIndexOf(' '))} ${count}x${(size / megabyte).toFixed(1)}`).join(', ')
}
