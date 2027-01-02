/** heart stands for lime and poplar, maple for all lobed leaves, small for birch and single leaflets of ash and the like */
export type LeafKind = 'heart' | 'maple' | 'small'

interface LeafLook {
  /** Layer of the cover tile with a carpet of these leaves, and the metres it covers before it repeats */
  layer: number
  width: number
  /** Least and most half length in metres */
  radius: [number, number]
  /** How fast the painted carpet closes: a share p of its leaves covers 1 - exp(-p * closes) of the ground, measured on the tile */
  closes: number
  /** Half of the outline from the tip to the stalk: degrees and share of the half length; all kinds have the same number of corners */
  outline: [number, number][]
}

export const leafKinds: Record<LeafKind, LeafLook> = {
  heart: { layer: 2, width: 1.9, radius: [0.022, 0.054], closes: 2.9, outline: [[0, 1], [9, 0.78], [22, 0.66], [40, 0.61], [60, 0.62], [82, 0.65], [104, 0.68], [125, 0.71], [145, 0.7], [160, 0.61], [172, 0.45], [180, 0.34]] },
  maple: { layer: 3, width: 2.7, radius: [0.04, 0.09], closes: 2.25, outline: [[0, 1], [9, 0.74], [16, 0.72], [27, 0.42], [40, 0.74], [51, 0.96], [62, 0.66], [80, 0.36], [100, 0.7], [128, 0.5], [160, 0.26], [180, 0.12]] },
  small: { layer: 4, width: 1.4, radius: [0.014, 0.034], closes: 2.6, outline: [[0, 1], [10, 0.8], [22, 0.68], [38, 0.62], [55, 0.6], [75, 0.6], [96, 0.62], [118, 0.64], [138, 0.62], [155, 0.56], [170, 0.46], [180, 0.42]] },
}

/** Least width of a leaf as a share of the outline; dry ones roll in at the sides */
export const slimmest = 0.7

/** Distance of the rim from the middle of a leaf in a direction, as a share of its half length */
export function findLeafRim({ kind, angle }: { kind: LeafKind; angle: number }) {
  const { outline } = leafKinds[kind]
  const degrees = Math.abs(angle) * (180 / Math.PI)
  const next = Math.max(outline.findIndex(([at]) => at >= degrees), 1)
  const [[from, start], [to, end]] = [outline[next - 1], outline[next]]
  return start + ((end - start) * (degrees - from)) / (to - from)
}
