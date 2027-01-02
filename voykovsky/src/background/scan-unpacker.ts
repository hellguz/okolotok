import { config } from '../config'
import { unpackScan, type PackedScan, type UnpackedScan } from '../materials/unpack-scan'

interface Job { scan: PackedScan; resolve: (scan: UnpackedScan | Promise<UnpackedScan>) => void; reject: (error: Error) => void }

const mostWorkers = 3

/** Unpacks the scans of the ground in workers of its own, which start at once; call finish() after the last one. Without workers, or where their script does not arrive, the page does it */
export class ScanUnpacker {
  private workers: Worker[] = []
  private jobs = new Map<number, Job>()
  private given = 0

  constructor() {
    if (!config.start.hasWorkers) return
    const count = Math.min(Math.max(Math.floor(navigator.hardwareConcurrency / 2), 1), mostWorkers)
    for (let i = 0; i < count; i++) this.workers.push(this.startWorker())
  }

  async run(scan: PackedScan): Promise<UnpackedScan> {
    if (this.workers.length === 0) return unpackScan(scan)
    return new Promise((resolve, reject) => {
      const id = this.given++
      this.jobs.set(id, { scan, resolve, reject })
      this.workers[id % this.workers.length].postMessage({ id, scan })
    })
  }

  finish() {
    for (const worker of this.workers) worker.terminate()
    this.workers = []
  }

  private startWorker() {
    const worker = new Worker(new URL('./scan-worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data: { id, result, error } }) => {
      const job = this.jobs.get(id)
      this.jobs.delete(id)
      if (error === undefined) job?.resolve(result)
      else job?.reject(new Error(`Unpacking a ground scan failed: ${error}`))
    }
    worker.onerror = () => this.workHere()
    return worker
  }

  /** What all the workers still had to do */
  private workHere() {
    this.finish()
    const left = [...this.jobs.values()]
    this.jobs.clear()
    for (const { scan, resolve } of left) resolve(unpackScan(scan))
  }
}
