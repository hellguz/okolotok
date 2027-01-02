import { type PartyKind, partyKinds } from './party-kinds'
import { type Mix, peopleSettings } from './people-settings'
import type { WalkingWeather } from './walking-weather'

/** Who sets out next at this hour; on ice elderly people and prams rather stay at home, in heavy rain and in blizzards those with children as well */
export function pickPartyKind({ weather, random }: { weather: WalkingWeather; random: () => number }): PartyKind {
  const { weekdayMix, weekendMix } = peopleSettings
  const mixes: Mix[] = weather.isWeekend ? weekendMix : weekdayMix
  const { shares } = mixes.find(({ until }) => weather.hour < until) ?? mixes[mixes.length - 1]
  let sum = 0
  for (const kind of partyKinds) sum += (shares[kind] ?? 0) * findWish(kind, weather)
  let left = random() * sum
  for (const kind of partyKinds) {
    left -= (shares[kind] ?? 0) * findWish(kind, weather)
    if (left < 0) return kind
  }
  return 'adult'
}

/** 1 in good weather, less for those whom ice, wet or cold keeps at home */
function findWish(kind: PartyKind, { ice, rain, snowfall, temperature }: WalkingWeather) {
  const isCareful = kind === 'elder' || kind === 'elders' || kind === 'pram'
  const onIce = isCareful ? 1 - (1 - peopleSettings.carefulOnIce) * Math.min(ice, 1) : 1
  const isStroll = isCareful || kind === 'family' || kind === 'friends' || kind === 'pair'
  const outside = isStroll ? 1 - 0.7 * Math.min(Math.max(rain, snowfall * 0.7), 1) : 1
  return temperature < -18 && isStroll ? onIce * outside * 0.4 : onIce * outside
}
