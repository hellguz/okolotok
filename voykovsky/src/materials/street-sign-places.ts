/** Pictures in the shared texture of street signs: left, top, width and height in pixels */
export const streetSignPlaces = {
  bigTwo: [0, 192, 128, 128],
  bigThree: [128, 192, 128, 128],
  bigFive: [256, 192, 128, 128],
  bigSix: [384, 192, 128, 128],
  bigSeven: [512, 192, 128, 128],
  chevron: [640, 192, 128, 128],
  keepRight: [768, 192, 128, 128],
  timetable: [896, 192, 128, 128],
  direction: [0, 320, 512, 256],
  distance: [512, 320, 512, 256],
  noEntry: [0, 576, 384, 136],
  wayIn: [384, 576, 384, 136],
  shopOne: [384, 832, 512, 96],
  shopTwo: [384, 928, 512, 96],
  stallFlowers: [0, 712, 192, 104],
  stallCoffee: [192, 712, 192, 104],
  stallGrill: [0, 816, 192, 104],
  stallTaxi: [192, 816, 192, 104],
} as const

export type StreetSign = keyof typeof streetSignPlaces
