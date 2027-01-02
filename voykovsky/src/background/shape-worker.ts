import { listBuffers } from './list-buffers'
import { loadShapeData } from './load-shape-data'
import { shapeFiles, shapeTasks, type ShapeData } from './shape-tasks'

/** Files by their names: each comes from the worker's own loading or from the page, whichever is first. The page may be busy or wait for the graphics chip for seconds, and the worker's requests may stand in a line behind the pictures of the page */
const files = new Map<string, Promise<unknown>>()
const handed = new Map<string, (data: unknown) => void>()

/** Builds shapes one after the other and hands the lists of numbers of each to the page; apart from worker.ts, so that the many workers of the trees need not load the builders */
self.addEventListener('message', ({ data }) => {
  if (data.file) return void handed.get(data.file)?.(data.data)
  const names: (keyof typeof shapeTasks)[] = data.names
  for (const file of new Set(names.flatMap((name): (keyof ShapeData)[] => shapeFiles[name]))) files.set(file, Promise.any([loadShapeData({ base: data.base, name: file }), new Promise((resolve) => handed.set(file, resolve))]))
  void build({ names, order: data.order })
})

async function build({ names, order }: { names: (keyof typeof shapeTasks)[]; order: object }) {
  for (const name of names) {
    try {
      const begun = performance.now()
      const loaded = Object.fromEntries(await Promise.all(shapeFiles[name].map(async (file) => [file, await files.get(file)])))
      const ready = performance.now()
      const result = Reflect.get(shapeTasks, name)({ ...order, ...loaded })
      self.postMessage({ name, result, loadMs: ready - begun, buildMs: performance.now() - ready }, { transfer: [...new Set(listBuffers(result))] })
    } catch (error) {
      // an error that is thrown in here would reach the page without its text
      self.postMessage({ name, error: String(error instanceof Error ? error.stack : error) })
    }
  }
}
