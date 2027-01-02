import { readTree } from '../storage/read-tree'
import type { SignData } from '../signs/sign-data'
import type { Area } from '../world/area'
import { buildSomeHouses, planHouses } from '../world/build-houses'
import type { HouseTile } from '../world/house-tiles'
import { listBuffers } from './list-buffers'
import { loadShapeData } from './load-shape-data'
import { takeSettings } from './take-settings'

/** What the page asks for: to unpack the houses that the build has ready, or their tops for the snow, which go to a port of their own, or to build the full ones of a tile */
type Order = { kind: 'unpack'; file: ArrayBuffer; settings: Parameters<typeof takeSettings>[0]; base: string } | { kind: 'tops'; file: ArrayBuffer; answer: MessagePort } | { kind: 'build'; tile: number; only: HouseTile['only']; names: string[] }

/** The files of the place and what all tiles share, kept as long as the page is open */
let ready: ReturnType<typeof prepare> | undefined

self.addEventListener('message', ({ data }: MessageEvent<Order>) => void answer(data))

/** Stays with the page and serves world/house-pages.ts, one order after the other */
async function answer(order: Order) {
  if (order.kind === 'tops') return sendTops(order)
  try {
    if (order.kind === 'unpack') {
      takeSettings(order.settings)
      const cooked = readTree(order.file)
      self.postMessage({ cooked }, { transfer: [...new Set(listBuffers(cooked))] })
      ready = prepare(order.base)
      // whoever asks for the first tile hears of a failure
      ready.catch(() => undefined)
      return
    }
    if (!ready) throw new Error('A tile was asked for before the houses')
    const layers = buildSomeHouses({ ...await ready, only: order.only, names: order.names })
    self.postMessage({ tile: order.tile, layers }, { transfer: [...new Set(listBuffers(layers))] })
  } catch (error) {
    // an error that is thrown in here would reach the page without its text
    self.postMessage({ error: String(error instanceof Error ? error.stack : error) })
  }
}

function sendTops({ file, answer }: { file: ArrayBuffer; answer: MessagePort }) {
  try {
    const tops = readTree(file)
    answer.postMessage({ tops }, listBuffers(tops))
  } catch (error) {
    answer.postMessage({ error: String(error) })
  }
}

async function prepare(base: string) {
  const [area, signs] = await Promise.all([loadShapeData<Area>({ base, name: 'area' }), loadShapeData<SignData>({ base, name: 'signs' })])
  const input = { area, signs: signs.walls, fronts: signs.fronts, mansards: signs.mansards }
  return { input, plan: planHouses(input) }
}
