import type { PartyKind } from './party-kinds'

/** Share of each kind among the parties that set out in some hours of the day */
export interface Mix { until: number; shares: Partial<Record<PartyKind, number>> }

/** Everything about how many people are out, who they are and how they walk. Numbers are estimates for a Moscow housing area beside a metro station, not counts */
export const peopleSettings = {
  /** Most people at once; arrays are made for this many */
  capacity: 320,
  /** Number of people against the usual one, from the settings panel */
  share: 1,
  /** People outside at the full hours from 0 to 24, mixed in between; the counts are for fine weather */
  weekday: [8, 5, 3, 3, 4, 12, 55, 180, 240, 150, 105, 110, 115, 120, 130, 150, 190, 230, 250, 210, 120, 95, 60, 25, 8],
  weekend: [14, 9, 5, 4, 4, 6, 15, 35, 65, 100, 125, 150, 165, 175, 180, 175, 170, 160, 145, 120, 90, 70, 45, 25, 14],
  /** Share of the people that stay out in bad weather at its worst; the smallest counts, not the product */
  outIn: { lightRain: 0.8, downpour: 0.4, lightSnow: 0.9, blizzard: 0.35, frost: 0.6, ice: 0.8, heat: 0.8 },
  /** Share of elderly people and prams that go out when all is ice */
  carefulOnIce: 0.5,
  weekdayMix: [
    { until: 5, shares: { adult: 8, pair: 2, dog: 1 } },
    { until: 7, shares: { adult: 8, dog: 3 } },
    { until: 9, shares: { adult: 9, pupil: 2.5, pupils: 0.7, parentAndChild: 2, dog: 0.8, elder: 0.4 } },
    { until: 12, shares: { adult: 3.5, elder: 3, elders: 0.6, pram: 1.2, parentAndChild: 0.5, dog: 0.5, pair: 0.4 } },
    { until: 16, shares: { adult: 3.5, elder: 2, elders: 0.6, pram: 1.4, pupil: 1.6, pupils: 1, parentAndChild: 0.6, dog: 0.3, pair: 0.6 } },
    { until: 20, shares: { adult: 7, pair: 1.3, parentAndChild: 1.4, family: 0.7, pram: 0.6, elder: 0.8, pupil: 0.5, dog: 0.8, friends: 0.4 } },
    { until: 24, shares: { adult: 5, pair: 2, dog: 1.6, friends: 0.6 } },
  ] satisfies Mix[],
  weekendMix: [
    { until: 6, shares: { adult: 5, pair: 2.5, friends: 1 } },
    { until: 10, shares: { adult: 4, dog: 2.4, elder: 2, pram: 0.5 } },
    { until: 19, shares: { adult: 3.5, pair: 1.8, family: 2, parentAndChild: 1.6, pram: 1.2, elder: 1.4, elders: 0.6, friends: 0.8, pupils: 0.6, dog: 0.7 } },
    { until: 24, shares: { adult: 4, pair: 2.4, dog: 1.5, friends: 1 } },
  ] satisfies Mix[],
  /** Metres per second on dry ground by age, in the order of ages; everyone differs from it by up to spread */
  pace: [1.35, 1.0, 1.2, 0.95, 1.4],
  spread: 0.12,
  /** Metres of a step on dry ground at that pace, as a share of the height of a person, by age; children and old people take more and shorter ones. The last is for dogs */
  steps: [0.405, 0.37, 0.39, 0.33, 1.1],
  rain: { hurry: 1.13, umbrellas: 0.6, umbrellaFrom: 0.12, umbrellaWindMost: 9, hoodFrom: 0.05 },
  ice: { pace: 0.6, elderlyPace: 0.52, step: 0.8, slipsPerHour: 6 },
  /** Metres that feet sink in where walking is slowest, the speed and the length of a step there, and the depth from which knees are lifted */
  snow: { deep: 0.3, slowest: 0.55, step: 0.92, wadeFrom: 0.07 },
  /** How far a shoe sinks as a share of the snow that lies there, and the most metres: on ways that people or ploughs have pressed, and in open snow, whose lower half carries */
  sinks: { pressed: { share: 0.15, most: 0.03 }, open: { share: 0.5, most: 0.26 } },
  /** Metres in which bodies keep others from their middle, and of the room that they need to walls */
  body: { radius: 0.24, room: 0.27, apart: 0.5, visitor: 0.75 },
  /** Seconds after which somebody at a kerb gives up and turns round */
  patience: 240,
  /** Metres that a new person must be from the visitor in full view; nearer ones only appear behind a door, behind the visitor or out of sight */
  farAway: 260,
}
