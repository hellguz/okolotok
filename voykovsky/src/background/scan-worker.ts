import { unpackScan } from '../materials/unpack-scan'

/** Unpacks the scans of the ground beside the page; apart from worker.ts, whose script is large and whose jobs take longer */
self.addEventListener('message', async ({ data: { id, scan } }) => {
  try {
    const result = await unpackScan(scan)
    self.postMessage({ id, result }, { transfer: [result.colours.buffer, ...(result.relief ? [result.relief.buffer] : [])] })
  } catch (error) {
    // a promise that fails in here would not reach the page
    self.postMessage({ id, error: String(error) })
  }
})
