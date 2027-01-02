/** What is known of a device before its graphics chip answers, as lines of a report */
export function describeBrowser() {
  return [navigator.userAgent, `${navigator.hardwareConcurrency} threads, memory ${Reflect.get(navigator, 'deviceMemory') ?? 'unknown'} GB, screen ${innerWidth}x${innerHeight}, ${devicePixelRatio.toFixed(2)} pixels per point`]
}
