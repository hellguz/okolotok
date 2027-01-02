import { coverLayers, currentLayer, litterMapLayout, slushLayer } from '../litter/litter-map-layout'

export type CoverPart = 'snow' | 'leaves' | 'maps' | 'current' | 'slush'

/** First layer of the cover tile and the one after the last of each part; the parts are painted side by side, because all of them together take seconds */
export const coverParts: Record<CoverPart, [number, number]> = { snow: [0, 2], leaves: [2, litterMapLayout.firstLayer], maps: [litterMapLayout.firstLayer, currentLayer], current: [currentLayer, slushLayer], slush: [slushLayer, coverLayers] }
