import type { WebGPURenderer } from 'three/webgpu'

/** One pass of a frame: what it draws into, and its milliseconds on the graphics chip where the chip can be timed */
export interface PassTime { name: string; time: number | undefined }
/** time runs from the start of the first pass to the end of the last one */
export interface ChipTimes { time: number | undefined; passes: PassTime[] }

type Backend = WebGPURenderer['backend']
type Timer = ReturnType<Backend['beginTimer']>
type Measurement = ReturnType<Backend['endTimer']>
interface PassContext { width: number; height: number; sampleCount: number; textures: object[] | null; depthTexture: object | null }

const hooks = ['beginRender', 'beginCompute'] as const

/** Times every render and compute pass of a frame by itself, with the timestamps that three.js writes for its own timer. Only while a speed test runs, as it replaces two methods of the backend */
export class PassTimer {
  private readonly backend: Backend
  /** True leaves the chip untimed while the passes are still listed */
  isPaused = false
  private isOn = false
  private frame: Timer = null
  private passes: { name: string; measurement: Measurement }[] = []

  constructor(renderer: WebGPURenderer) {
    this.backend = renderer.backend
  }

  start() {
    if (this.isOn) return
    this.isOn = true
    for (const hook of hooks) {
      const usual = readMethod({ backend: this.backend, name: hook })
      Reflect.set(this.backend, hook, (target: unknown) => this.time({ target, usual }))
    }
  }

  /** Gives the backend its own methods back */
  stop() {
    if (!this.isOn) return
    this.isOn = false
    for (const hook of hooks) Reflect.deleteProperty(this.backend, hook)
  }

  beginFrame() {
    this.passes = []
    this.frame = this.isPaused ? null : this.backend.beginTimer()
  }

  async endFrame(): Promise<ChipTimes> {
    const { passes, frame } = this
    this.passes = []
    this.frame = null
    const [whole, ...times] = await Promise.all([this.backend.endTimer(frame), ...passes.map(({ measurement }) => measurement)])
    return { time: whole?.delta, passes: passes.map(({ name }, i) => ({ name, time: times[i]?.delta })) }
  }

  private time({ target, usual }: { target: unknown; usual: (target: unknown) => void }) {
    const timer = this.isPaused ? null : this.backend.beginTimer()
    usual(target)
    // ended at once, it holds the timestamps of this pass alone and not those of the passes inside it
    this.passes.push({ name: isPassContext(target) ? describePass({ backend: this.backend, context: target }) : 'compute', measurement: this.backend.endTimer(timer) })
  }
}

function readMethod({ backend, name }: { backend: Backend; name: string }): (target: unknown) => void {
  const method: unknown = Reflect.get(backend, name)
  if (typeof method !== 'function') throw new Error(`The backend has no ${name}`)
  return (target) => { method.call(backend, target) }
}

function isPassContext(target: unknown): target is PassContext {
  return typeof target === 'object' && target !== null && 'isRenderContext' in target && 'textures' in target
}

/** Size, formats of the colour pictures and of the depth, and samples per pixel */
function describePass({ backend, context: { width, height, sampleCount, textures, depthTexture } }: { backend: Backend; context: PassContext }) {
  const colours = textures ? textures.map((texture) => readFormat({ backend, texture })) : ['screen']
  const depth = depthTexture ? [readFormat({ backend, texture: depthTexture })] : []
  return `${width}x${height} ${[...colours, ...depth].join('+')}${sampleCount > 1 ? ` x${sampleCount}` : ''}`
}

/** The format that the graphics chip stores, which three.js picks from format and type */
function readFormat({ backend, texture }: { backend: Backend; texture: object }) {
  const get: unknown = Reflect.get(backend, 'get')
  if (typeof get !== 'function') return '?'
  const data: unknown = get.call(backend, texture)
  const stored: unknown = typeof data === 'object' && data !== null ? Reflect.get(data, 'texture') : undefined
  return stored instanceof GPUTexture ? stored.format : '?'
}
