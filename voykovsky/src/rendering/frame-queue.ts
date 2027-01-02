import type { WebGPURenderer } from 'three/webgpu'
import { config } from '../config'

/** Milliseconds after which an answer of the chip no longer holds up the next frame, as one that never came would stop the picture for good */
const longestWait = 5000

/** Keeps drawn frames from piling up in front of the graphics chip: they would not come faster, only later after the walker has moved */
export class FrameQueue {
  private queue: GPUQueue | undefined
  private waiting = 0

  constructor(renderer: WebGPURenderer) {
    const { backend } = renderer
    if ('device' in backend && backend.device instanceof GPUDevice) this.queue = backend.device.queue
  }

  /** Whether the next frame should wait for the next turn of the screen */
  get isFull() {
    const { mostWaiting } = config.picture
    return mostWaiting > 0 && this.waiting >= mostWaiting
  }

  /** Call after drawing a frame */
  async follow() {
    if (!this.queue) return
    this.waiting++
    await Promise.race([this.queue.onSubmittedWorkDone(), new Promise((resolve) => setTimeout(resolve, longestWait))])
    this.waiting--
  }
}
