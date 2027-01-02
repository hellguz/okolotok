import { Color } from 'three/webgpu'
import { addText } from './add-text'
import type { Plane } from './plane'
import type { Run } from './sign-data'
import type { SignKit } from './sign-kit'

/** Share of a row that capital letters fill */
const capShare = 0.62
/** Space between two parts of a row, in capital heights */
const gap = 0.45

export interface RowLook { d: number; glow: number; raised?: { deep: number; side?: string }; outline?: string; ink?: Color }

/** Rows of text centred on a board of the given size; every row is as large as its width allows; returns width and height of the text */
export function addRows({ kit, plane, lines, size: [width, height], look }: { kit: SignKit; plane: Plane; lines: Run[][]; size: [number, number]; look: RowLook }) {
  const row = height / lines.length
  const extents = lines.map((runs, i) => addRow({ kit, plane, runs, width, row, y: height / 2 - row * (i + 0.5), look }))
  return Math.max(...extents)
}

function addRow({ kit, plane, runs, width, row, y, look }: { kit: SignKit; plane: Plane; runs: Run[]; width: number; row: number; y: number; look: RowLook }) {
  const { glyphs } = kit
  // widths for capitals one metre high
  const widths = runs.map(([text, , font]) => glyphs.lay({ text, font }).width / glyphs.cap(font))
  const whole = widths.reduce((sum, own) => sum + own, gap * (runs.length - 1))
  const cap = Math.min(row * capShare, width / whole)
  let x = (-whole * cap) / 2
  runs.forEach(([text, paint, font], i) => {
    const colour = look.ink ?? new Color(paint)
    const { d, glow, raised, outline } = look
    const job = { kit, plane, text, font, x, y: y - cap / 2, size: cap / glyphs.cap(font), d, colour, glow }
    if (outline) addText({ ...job, isRim: true, colour: new Color(outline) })
    addText({ ...job, d: outline ? d + 0.004 : d, raised: raised && { deep: raised.deep, side: raised.side ? new Color(raised.side) : colour.clone().multiplyScalar(0.55) } })
    x += (widths[i] + gap) * cap
  })
  return whole * cap
}
