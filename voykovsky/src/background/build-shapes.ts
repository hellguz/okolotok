import { config } from '../config'
import type { HouseShapes } from '../world/build-houses'
import type { CookedHouses } from '../world/house-tiles'
import { shapeFiles, shapeTasks, type ShapeData, type ShapeOrder, type ShapeTasks } from './shape-tasks'

/** The files of the place as the page loads them, for when it has to build itself */
type Files = { [Key in keyof ShapeData]: Promise<ShapeData[Key]> }

/** What is still awaited from one worker, by the name of the shape */
type Waiting = Map<string, { resolve: (shape: unknown) => void; reject: (error: Error) => void }>

/** Builds houses, ground and street parts beside the page: the houses in a worker of their own, as they take longest, the other two one after the other in a second one. The workers load their files themselves and get them from the page as well, whichever is first, so they start at once even while the page is busy or waits for the graphics chip. cooked are houses that the build has ready, which then need no worker. Without workers, or where their script does not arrive, the page builds from the files that it has loaded itself */
export function buildShapes({ order, files, cooked }: { order: ShapeOrder; files: Files; cooked?: Promise<CookedHouses | undefined> }): { [Name in keyof ShapeTasks]: Promise<ReturnType<ShapeTasks[Name]>> } {
  if (!config.start.hasWorkers) return { houses: buildHere({ name: 'houses', order, files }), ground: buildHere({ name: 'ground', order, files }), streetParts: buildHere({ name: 'streetParts', order, files }) }
  const second = startWorker({ names: ['ground', 'streetParts'], order, files })
  return { houses: cooked ? cooked.then((found) => found?.shapes ?? buildBeside({ order, files })) : buildBeside({ order, files }), ground: wait({ waiting: second, name: 'ground' }), streetParts: wait({ waiting: second, name: 'streetParts' }) }
}

function buildBeside({ order, files }: { order: ShapeOrder; files: Files }): Promise<HouseShapes> {
  return wait({ waiting: startWorker({ names: ['houses'], order, files }), name: 'houses' })
}

function wait({ waiting, name }: { waiting: Waiting; name: keyof ShapeTasks }) {
  return new Promise<any>((resolve, reject) => waiting.set(name, { resolve, reject }))
}

function startWorker({ names, order, files }: { names: (keyof ShapeTasks)[]; order: ShapeOrder; files: Files }) {
  const waiting: Waiting = new Map()
  const worker = new Worker(new URL('./shape-worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = ({ data: { name, result, error, loadMs, buildMs } }) => {
    const asked = waiting.get(name)
    waiting.delete(name)
    if (waiting.size === 0) worker.terminate()
    if (error !== undefined) return asked?.reject(new Error(`Building ${name} failed: ${error}`))
    // for scripts/measure-start.mjs: when the shape came, and how long its worker waited for its files and built
    performance.mark(`${name} came after ${Math.round(loadMs)} + ${Math.round(buildMs)} ms`)
    asked?.resolve(result)
  }
  // an error without a message means that the script did not arrive, as it happens on a weak connection
  worker.onerror = ({ message }) => {
    worker.terminate()
    for (const name of names) {
      if (message) waiting.get(name)?.reject(new Error(`Building ${name} failed: ${message}`))
      else waiting.get(name)?.resolve(buildHere({ name, order, files }))
    }
  }
  worker.postMessage({ names, order, base: document.baseURI })
  // the worker takes the file from here if that is faster than its own loading; a failure is told to whoever loads the file on the page
  for (const file of new Set(names.flatMap((name): (keyof ShapeData)[] => shapeFiles[name]))) void files[file].then((data) => waiting.size > 0 && worker.postMessage({ file, data }), () => undefined)
  return waiting
}

async function buildHere<Name extends keyof ShapeTasks>({ name, order, files }: { name: Name; order: ShapeOrder; files: Files }) {
  const loaded = await Promise.all(shapeFiles[name].map(async (file) => [file, await files[file]]))
  return Reflect.apply(shapeTasks[name], undefined, [{ ...order, ...Object.fromEntries(loaded) }])
}
