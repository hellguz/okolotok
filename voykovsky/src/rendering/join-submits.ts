import type { WebGPURenderer } from 'three/webgpu'
import { config } from '../config'

/**
 * three.js hands every pass to the chip on its own, about 22 times per frame, and each handing over costs the page more than a small pass itself.
 * With config.page.joinsSubmits the passes wait and go together, in the same order. Whatever the chip would see in another order goes first:
 * before anything is written into a buffer or a picture, before one of them is thrown away or read back, and before anybody asks whether the chip is done,
 * the waiting passes are handed over. At the end of the page's turn nothing waits. Call once after renderer.init().
 */
export function joinSubmits(renderer: WebGPURenderer) {
  const device = readDevice(renderer)
  if (!(device instanceof GPUDevice)) return
  const { queue } = device
  const waiting: GPUCommandBuffer[] = []
  const submit = queue.submit.bind(queue)
  const flush = () => {
    if (waiting.length === 0) return
    submit(waiting)
    waiting.length = 0
  }
  queue.submit = (buffers) => {
    if (!config.page.joinsSubmits) {
      flush()
      return submit(buffers)
    }
    if (waiting.length === 0) queueMicrotask(flush)
    for (const buffer of buffers) waiting.push(buffer)
  }
  for (const name of ['writeBuffer', 'writeTexture', 'copyExternalImageToTexture', 'onSubmittedWorkDone']) flushBefore({ owner: queue, name, flush })
  for (const owner of [GPUBuffer.prototype, GPUTexture.prototype]) flushBefore({ owner, name: 'destroy', flush })
  flushBefore({ owner: GPUBuffer.prototype, name: 'mapAsync', flush })
}

/** Has the waiting passes handed over before a function of the chip does its work */
function flushBefore({ owner, name, flush }: { owner: object; name: string; flush: () => void }) {
  const usual = Reflect.get(owner, name)
  if (typeof usual !== 'function') throw new Error(`The chip has no ${name}`)
  Reflect.set(owner, name, function afterPasses(this: unknown, ...input: unknown[]) {
    flush()
    return Reflect.apply(usual, this, input)
  })
}

/** The device of the chip, which the types of the renderer do not show */
function readDevice(renderer: WebGPURenderer): unknown {
  const backend: object = renderer.backend
  return 'device' in backend ? backend.device : undefined
}
