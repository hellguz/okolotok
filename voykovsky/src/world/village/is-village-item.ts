import type { StreetObjectKind, VillageItemKind } from '../area'

const kinds: ReadonlySet<StreetObjectKind> = new Set<VillageItemKind>(['shed', 'bath-house', 'greenhouse', 'wood-pile', 'well', 'vegetable-bed', 'yard-gate', 'letter-box', 'water-barrel', 'wooden-pole', 'concrete-pole', 'transformer', 'water-tower', 'summer-toilet'])

export function isVillageItem(kind: StreetObjectKind): kind is VillageItemKind {
  return kinds.has(kind)
}
