import { localItems } from './storage/place-items'

/** Kinds of anti-aliasing: collected over many frames, two that look for jagged edges in the finished picture, several samples per pixel, or none */
export const smoothings = { temporal: 'over time', smaa: 'edges, fine (SMAA)', fxaa: 'edges, quick (FXAA)', msaa: '4 samples (MSAA)', none: 'off' }

const key = 'smoothing'

/** The kind chosen in the settings panel, if any */
export function readSmoothing() {
  const wanted = localItems.getItem(key)
  return wanted !== null && wanted in smoothings ? wanted : undefined
}

export function keepSmoothing(smoothing: string) {
  localItems.setItem(key, smoothing)
}
