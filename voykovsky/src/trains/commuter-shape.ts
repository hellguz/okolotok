/** Metres of the commuter train above the rails and from the middle of a car; invented, in the sizes that the line allows */
export const commuterShape = {
  /** Half the length of the body and the place where the cab starts to round */
  end: 10.72,
  cab: 8.55,
  nose: 10.98,
  bogie: 7.4,
  wheelbase: 2.5,
  floor: 1.28,
  ceiling: 3.5,
  half: 1.74,
  inner: 1.655,
  /** The flat part of the side, where windows and doors are */
  flat: { low: 1.02, high: 3.16 },
  window: { low: 1.98, high: 2.92 },
  door: { low: 1.2, high: 3.1, width: 1.4 },
  roof: 4.22,
  wire: 5.85,
  /** From the flat side over the roof to its middle: metres aside and up */
  shoulder: [[1.74, 3.16], [1.735, 3.32], [1.7, 3.5], [1.62, 3.68], [1.48, 3.84], [1.27, 3.97], [0.98, 4.08], [0.62, 4.16], [0.3, 4.205], [0, 4.22]],
  /** From the flat side down to the edge of the skirt */
  skirt: [[1.74, 1.02], [1.725, 0.9], [1.68, 0.76], [1.6, 0.62]],
}

export type Bay = { kind: 'wall' | 'window' | 'door'; from: number; to: number }

/** Fields of the side from the rear to the front */
export function listBays(hasCab: boolean): Bay[] {
  const { end, cab, door } = commuterShape
  const doors = hasCab ? [-7.6, 0, 6.6] : [-7.6, 0, 7.6]
  const last = hasCab ? cab : end
  const edges = [-end, ...doors.flatMap((x) => [x - door.width / 2, x + door.width / 2]), last]
  return edges.slice(1).flatMap((to, i): Bay[] => (i % 2 ? [{ kind: 'door', from: edges[i], to }] : splitWindows({ from: edges[i], to })))
}

function splitWindows({ from, to }: { from: number; to: number }): Bay[] {
  const length = to - from
  const count = Math.floor((length - 0.3) / 1.72)
  if (count === 0) return [{ kind: 'wall', from, to }]
  const post = 0.2
  const wide = Math.min((length - post * (count + 1)) / count, 1.62)
  const edge = (length - count * wide - (count - 1) * post) / 2
  const windows = Array.from({ length: count }, (_, i) => from + edge + i * (wide + post))
  return [
    { kind: 'wall', from, to: windows[0] },
    ...windows.flatMap((start, i): Bay[] => [{ kind: 'window', from: start, to: start + wide }, { kind: 'wall', from: start + wide, to: windows[i + 1] ?? to }]),
  ]
}
