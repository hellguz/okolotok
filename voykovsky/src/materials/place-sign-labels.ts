import { letterKey } from './letter-key'

export const signColumns = 4

/** Where every label and every text of letters lies in the shared picture of createSignMaterial, as u0, v0, u1, v1; needs no page, so that houses can be built beside it */
export function placeSignLabels({ labels, letters = [] }: { labels: string[]; letters?: string[] }) {
  const filling = new Map(letters.map((text) => [letterKey(text), text]))
  const names = [...new Set([...labels, ...filling.keys()])]
  const rows = Math.max(Math.ceil(names.length / signColumns), 1)
  const places = new Map<string, number[]>(names.map((name, i) => {
    const [c, r] = [i % signColumns, Math.floor(i / signColumns)]
    return [name, [c / signColumns, 1 - (r + 1) / rows, (c + 1) / signColumns, 1 - r / rows]]
  }))
  return { filling, names, rows, places }
}
