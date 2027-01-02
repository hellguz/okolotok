import place from 'place-data'
import { MathUtils, StorageBufferAttribute } from 'three/webgpu'
import { decodeMap, type MapPixels } from '../storage/decode-map'
import { siteFiles } from '../storage/site-files'
import { asphaltScan, placePaving } from './ground-scans'
import { groundFiles, type GroundArrays } from './load-ground-arrays'

/** Which paving lies where, for the shaders. One buffer and no textures, because the ground already reads nearly as many of both as a shader may on built-in graphics. Its vec4 are first the layings, four each (tone and contrast; cosine and sine of the direction, layer of the scan and repeats per metre; depth, length, joint and variety of the slabs; gain of the scan, dirt and spots), from firstRecord on the records, two each (angle and offset of two lines; numbers of the layings in the four corners between them), and from firstCell on the cells of the map row by row, each only the number of its record, four in a vec4 */
export interface PavingPattern { table: StorageBufferAttribute; firstRecord: number; firstCell: number; columns: number; rows: number; cell: number }

/** Kind of paving with its own direction, written by scripts/place/paving_pattern.py; slabs have a row and no scan, setts a scan. Tone is a colour, turn a compass heading, dirt 0-1 the stains and damp joints, spots the share of places with gum or lichen */
interface Laying { scan: string | null; tone: string; turn: number; contrast?: number; row?: number; length?: number; joint?: number; variety?: number; dirt?: number; spots?: number }

interface PatternFile { cell: number; columns: number; rows: number; layings: Laying[]; records: number[] }

export const pavingPatternLayout = { recordParts: 2, layingParts: 4 }

/** How much of the asphalt scan shows as the grain of slabs */
const slabGrain = 0.3

/** Nothing for places without the mark ground.pattern in place.json, which keep the paving of the kinds map */
export async function loadPavingPattern({ arrays }: { arrays: Promise<GroundArrays> }): Promise<PavingPattern | undefined> {
  if (!place.ground.pattern) return undefined
  const [file, numbers, { peaks }] = await Promise.all([loadFile(), loadCells(), arrays])
  const { cell, columns, rows, layings, records } = file
  if (numbers.length !== columns * rows) throw new Error(`paving-cells.png has ${numbers.length} cells, paving-pattern.json ${columns * rows}`)
  const described = layings.flatMap((laying) => describeLaying({ laying, peaks }))
  const [firstRecord, firstCell] = [described.length / 4, (described.length + records.length) / 4]
  const table = new Float32Array((firstCell + Math.ceil(numbers.length / 4)) * 4)
  table.set(described)
  table.set(records, firstRecord * 4)
  table.set(numbers, firstCell * 4)
  return { table: new StorageBufferAttribute(table, 4), firstRecord, firstCell, columns, rows, cell }
}

function describeLaying({ laying, peaks }: { laying: Laying; peaks: number[] }) {
  const { scan: name, tone, turn, contrast = slabGrain, row = 0, length = 1, joint = 0, variety = 0, dirt = 0, spots = 0 } = laying
  const scan = name ? placePaving.find(({ file }) => file === name) : asphaltScan
  if (!scan) throw new Error(`paving-pattern.json names the scan ${name}, which ground.paving in place.json does not list`)
  const layer = groundFiles.indexOf(scan.file)
  const heading = turn * MathUtils.DEG2RAD
  // without peaks the array holds colours
  const gain = (peaks[layer] ?? 1) / scan.mean
  return [...readTone(tone), contrast, Math.sin(heading), -Math.cos(heading), layer, 1 / scan.size[0], row, length, joint, variety, gain, dirt, spots, 0]
}

/** Light of red, green and blue in a colour like #827677 */
function readTone(tone: string) {
  if (!/^#[\da-f]{6}$/i.test(tone)) throw new Error(`paving-pattern.json has the tone ${tone}`)
  return [1, 3, 5].map((start) => MathUtils.clamp(parseInt(tone.slice(start, start + 2), 16) / 255, 0, 1)).map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
}

async function loadFile(): Promise<PatternFile> {
  const response = await siteFiles.load('data/paving-pattern.json')
  if (!response.ok) throw new Error('paving-pattern.json is missing, run scripts/place/bake-place.py')
  return response.json()
}

/** The number of each cell stands in red and, times 256, in green */
async function loadCells() {
  const response = await siteFiles.load('data/paving-cells.png')
  if (!response.ok) throw new Error('paving-cells.png is missing, run scripts/place/bake-place.py')
  const file = await response.arrayBuffer()
  const { data, stride, red, width, height } = await decodeMap(file).catch(() => readCanvas(file))
  const numbers = new Uint32Array(width * height)
  for (let i = 0; i < numbers.length; i++) {
    const from = Math.floor(i / width) * stride + (i % width) * 4
    numbers[i] = data[from + red] + data[from + 1] * 256
  }
  return numbers
}

async function readCanvas(file: ArrayBuffer): Promise<MapPixels> {
  const image = await createImageBitmap(new Blob([file]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const { width, height } = image
  const context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('No 2D canvas to unpack the cells of the paving')
  context.drawImage(image, 0, 0)
  image.close()
  return { data: new Uint8Array(context.getImageData(0, 0, width, height).data.buffer), stride: width * 4, red: 0, width, height }
}
