import type { DataArrayTexture } from 'three/webgpu'
import { nextFrame } from '../next-frame'
import type { Steps } from '../weather/steps'
import { workInTurns } from '../work-in-turns'
import { loadGroundArrays, type GroundArrays } from './load-ground-arrays'

/** Unpacks the ground scans again with the width of config.picture.groundPixels, after that has changed, from the files that the browser has kept, and hands them to the graphics chip in the textures that all materials hold. Where the arrays hold brightness as a share of the peak of each scan, the programs of the ground hold those peaks as numbers: so the new brightness is written as a share of the peaks that the programs know, which gives the same light to within one step of 255, and no program has to be built again */
export async function resizeGroundArrays(arrays: GroundArrays) {
  const made = await loadGroundArrays()
  if (made.peaks.length > 0) await workInTurns(keepPeaks({ made, peaks: arrays.peaks }))
  move({ from: made.colour, to: arrays.colour })
  // each is sent to the chip in the frame that draws it next, and one is enough for a frame
  await nextFrame()
  move({ from: made.relief, to: arrays.relief })
}

/** A layer per step; a scan whose new peak is the old one stays as it is */
function* keepPeaks({ made: { colour, peaks: fresh }, peaks }: { made: GroundArrays; peaks: number[] }): Steps<void> {
  const { data, width, height } = colour.image
  if (!(data instanceof Uint8Array)) throw new Error('The scans of the ground have no numbers to write')
  for (const [layer, peak] of fresh.entries()) {
    const gain = peak / peaks[layer]
    if (gain === 1) continue
    const end = (layer + 1) * width * height
    for (let i = layer * width * height; i < end; i++) data[i] = Math.min(Math.round(data[i] * gain), 255)
    yield
  }
}

/** The texture stays the same object, which all materials hold */
function move({ from, to }: { from: DataArrayTexture; to: DataArrayTexture }) {
  to.dispose()
  to.image = from.image
  to.needsUpdate = true
}
