import type { TownItemKind, StreetObjectKind } from '../area'

const kinds: ReadonlySet<StreetObjectKind> = new Set<TownItemKind>(['flower-stand', 'coffee-stand', 'grill-kiosk', 'market-stall', 'taxi-stand', 'parked-bus', 'parcel-locker', 'fighter-monument', 'carrier-monument', 'octagon-fountain', 'chalet', 'barrel-canopy'])

export function isTownItem(kind: StreetObjectKind): kind is TownItemKind {
  return kinds.has(kind)
}
