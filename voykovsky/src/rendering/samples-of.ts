/** Samples per pixel with which the scene is drawn for a kind of anti-aliasing */
export function samplesOf(smoothing: string) {
  return smoothing === 'msaa' ? 4 : 0
}
