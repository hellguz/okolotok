import place from 'place-data'

/** Real size in metres and mean brightness of a ground scan */
export interface GroundScan { file: string; size: [number, number]; mean: number }

/** What a kind of paving looks like: its brightness on the ground, and the hues of its stones and of the sand and moss between them, each with a brightness of 1 */
interface PavingScan { /** Real size of the picture in metres, if not 3 x 3; the relief of all is laid as 3 x 3 m */ side?: number; /** Slabs across and down the picture, if its joints lie on such a grid, counted over 3 x 3 m */ slabs?: [number, number]; /** Loose stones, which lie anywhere */ isLoose?: boolean; /** The picture has the colours of another kind, so only its brightness counts */ isRecoloured?: boolean; mean: number; tone: number; stone: [number, number, number]; joint: [number, number, number] }

/** Paving that places may lay, with pictures of 3 x 3 m unless side says else; numbers from scripts/measure_ground.py */
const pavingScans = {
  'setts-arcs': { mean: 0.096, tone: 0.13, stone: [1.08, 0.99, 0.9], joint: [1.13, 0.99, 0.7] },
  'setts-rows': { mean: 0.096, tone: 0.13, stone: [1.19, 0.96, 0.85], joint: [1.14, 0.99, 0.68] },
  'setts-large': { mean: 0.164, tone: 0.18, stone: [1.1, 0.98, 0.86], joint: [1.12, 1, 0.67] },
  'granite-slabs': { mean: 0.275, tone: 0.25, stone: [1.09, 0.99, 0.86], joint: [1.07, 0.99, 0.87] },
  'concrete-tiles': { slabs: [6, 6], mean: 0.222, tone: 0.21, stone: [1.07, 0.99, 0.84], joint: [1.09, 0.99, 0.79] },
  'concrete-slabs': { slabs: [1, 2], mean: 0.234, tone: 0.22, stone: [1.06, 1, 0.85], joint: [1.09, 1, 0.77] },
  /** Small grey bricks, the usual pavers with colours of their own */
  'concrete-bricks': { side: 1.8, isRecoloured: true, mean: 0.299, tone: 0.146, stone: [1.155, 0.965, 0.732], joint: [1.2, 0.97, 0.62] },
  /** Granite hills; the scan is only a stand-in, see sampleBareRock */
  'bare-rock': { isLoose: true, mean: 0.158, tone: 0.2, stone: [1.05, 0.99, 0.93], joint: [1.1, 1, 0.8] },
  'gravel-yard': { isLoose: true, mean: 0.158, tone: 0.16, stone: [1.19, 0.97, 0.71], joint: [1.22, 0.97, 0.69] },
} satisfies Record<string, PavingScan>

export type PavingName = keyof typeof pavingScans
/** Files of kinds that share the scan of another */
const files: Partial<Record<PavingName, string>> = { 'concrete-bricks': 'pavers', 'bare-rock': 'gravel-yard' }
export type AsphaltName = 'asphalt' | 'asphalt-broken'

const pavingSize: [number, number] = [3, 3]
/** Green in the kinds map up to which the first, second and third paving reaches */
export const pavingEnds = [0.27, 0.6, 0.82]

/** Own paving of the place, one after the other for rising green in the kinds map; empty where the usual slabs and pavers lie */
export const placePaving = findPaving()

/** Usual scans, or those that the place has instead */
export const asphaltScan: GroundScan = place.ground.asphalt === 'asphalt-broken' ? { file: 'asphalt-broken', size: [4, 4], mean: 0.108 } : { file: 'asphalt', size: [2.5, 2.5], mean: 0.193 }
export const pavingScan = placePaving[0] ?? { file: 'paving', size: [2.7, 3.6], mean: 0.183 }
export const paversScan = placePaving[1] ?? { file: 'pavers', size: [1.8, 1.8], mean: 0.299 }
/** Whether blue of the soil map says how sound the asphalt is and how tall the grass, see scripts/street_level.py */
export const hasWearMap = place.ground.wearMap === true
/** Whether the last paving of the place is bare rock */
export const hasBareRock = place.ground.paving?.[pavingEnds.length] === 'bare-rock'
/** Third and fourth paving of the place */
export const moreScans = placePaving.slice(2)

function findPaving(): (GroundScan & PavingScan)[] {
  const names = place.ground.paving ?? []
  if (names.length > pavingEnds.length + 1) throw new Error(`place.json names ${names.length} kinds of paving, there is room for ${pavingEnds.length + 1}`)
  return names.map((name) => {
    const scan: PavingScan | undefined = pavingScans[name]
    if (!scan) throw new Error(`place.json names the paving ${name}, which does not exist`)
    return { file: files[name] ?? name, size: pavingSize, ...scan }
  })
}
