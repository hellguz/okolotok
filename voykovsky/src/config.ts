import place from 'place-data'
import type { TramKinds } from './trams/moves/plan-day'
import { usualAmounts } from './weather/weather-amounts'
import { automaticWeather, usualLength } from './weather/weather-by-hand'

/** Which trams run: modern, old or both */
const trams: { kinds: TramKinds } = { kinds: 'both' }

/** All tunable inputs of this experiment in one place */
export const config = {
  /** Date, time, weather and picture; the settings panel (key G) changes a copy of these and can hand it back as JSON */
  environment: {
    month: 8,
    day: 1,
    /** Time of the clocks there */
    hour: 15.5,
    /** by date, none, opening or full; the ground always follows the date */
    leaves: 'by date',
    /** Uses the two angles below instead of date and time */
    manualSun: false,
    sunElevation: 40,
    sunAzimuth: 238,
    sunStrength: 1,
    skyStrength: 1,
    exposure: 1,
    /** How far eyes adapt to shade: 0 not at all, 1 completely */
    shadeAdaptation: 0.7,
    /** Share of light lost per metre, squared; 0.0005 is a clear day */
    haze: 0.0005,
    /** One of the names in weather/weather-kinds.ts */
    weather: 'clear',
    /** What sliders of the weather took over; all automatic at the start, see weather/weather-by-hand.ts */
    ...automaticWeather,
    /** How long the weather has been like this, and the weather before it, see weather/read-spells.ts */
    days: usualLength,
    spells: '',
    /** Degrees above the usual of date and hour, and the names of the causes that somebody set by hand, see weather/list-by-hand.ts */
    warmth: usualLength,
    byHand: '',
    ...usualAmounts,
    cloudCover: 0.28,
    cloudDensity: 0.3,
    contrast: 1.18,
    saturation: 1.1,
    /** Width of shadow edges in metres */
    shadowSoftness: 0.05,
    occlusion: 0.8,
    /** automatic, on or off */
    lamps: 'automatic',
    lampStrength: 1,
    /** Share of windows with light in the evening; config.windows says how many are left later */
    litWindows: 0.34,
  },
  /** Where the sun is worked out for, and hours ahead of UTC, see place.json */
  place: { ...place.centre, ...place.time },
  /** Sunlight above the air, how much of each colour one air mass takes away on a clear day, the share of that loss which still reaches the clouds of a high sun, whose blue surroundings make up for it, and the share under a closed cover, whose light is mixed from all sides; lowSunHaze is the further loss of each air mass beyond hazeFrom. Between the two heights of byDay (in degrees) all this takes over from low: what air and dust leave of a low sun as [height, red, green, blue], on the ground, on the clouds and on the high thin clouds, which it still reaches when it has set below. disc is the light of the sun itself as [height, red, green, blue] in brightnesses of the sky, near the horizon not much brighter than the glow around it, as the tone curve would bleach its red. lowSky, see create-low-sky.ts: the brightness (again of the sky) from which bright parts give way, radians around the sun and above the horizon in which the light is warm, how much green is left between yellow and blue, warm the colour towards the sun, fire the orange to red close around it, with how far that reaches in radians around the sun and above the horizon, its share, its brightness next to the sky there and its colour, belt the pink above the horizon opposite the sun, with its middle and width in radians, its least brightness, its share and its colour, dust the pale haze in the last degrees above the ground, with its share there, its least brightness next to that at which bright parts give way, and how much it takes of the colour of the sun, glow the light around the sun, of which the sky itself shows the share shown, as more would wash out the red, stronger in what windows, wet ground and water mirror, as they show the sun itself broken up. dusk the colour of a closed cover under a low sun. haze is what a low sun shows of the summer air: most is added to the density, all of it below the height to and nothing above from, in colours by steps of 45 degrees away from the sun, of which the one below the sun is at most mostGlare times as bright as its neighbour */
  sun: {
    aboveAir: 12.6,
    extinction: [0.15, 0.24, 0.36],
    cloudExtinction: 0.3,
    overcastExtinction: 0.08,
    lowSunHaze: [0, 0, 0.4],
    hazeFrom: 2.4,
    byDay: [6, 14],
    disc: [[-1, 4, 0.95, 0.01], [0.3, 4.7, 1.25, 0.015], [2, 5.6, 1.95, 0.03], [3, 6.1, 2.5, 0.05], [5, 8, 4.6, 0.4], [8.2, 23.6, 18.3, 8], [9, 26, 21, 11], [14, 69, 58.3, 37.1]],
    lowSky: {
      knee: 1.15,
      reach: 0.42,
      lowest: 0.1,
      green: 1.03,
      warm: [[-3, 1, 0.42, 0.34], [0, 1, 0.29, 0.1], [2, 1, 0.38, 0.1], [5, 1, 0.57, 0.18], [8.2, 1, 0.776, 0.437], [10, 1, 0.88, 0.66], [14, 1, 0.99, 0.98]],
      fire: { reach: 0.9, height: 0.16, share: [[-5, 0.02], [-3, 0.5], [-1, 0.95], [2, 0.97], [5, 0.9], [10, 0.8], [14, 0.01]], light: [[-3, 0.95], [-1, 0.6], [0, 0.43], [2, 0.46], [5, 0.7], [10, 0.88]], colour: [[-3, 1, 0.28, 0.1], [0, 1, 0.18, 0.015], [2, 1, 0.235, 0.018], [5, 1, 0.36, 0.035], [10, 1, 0.56, 0.15]] },
      belt: { middle: 0.16, width: 0.11, bright: 0.6, share: [[-6, 0.02], [-3, 0.6], [0, 0.75], [2, 0.6], [5, 0.35], [10, 0.02]], colour: [1.22, 0.9, 1.12] },
      dust: { share: 0.7, height: 0.055, bright: 0.87, hue: 0.4, colour: [1.03, 0.985, 1] },
      glow: { size: { near: 0.035, wide: 0.16 }, marks: [[-3, 0.05], [-1, 0.2], [0, 0.4], [2, 0.9], [5, 1.35], [9, 1.8], [14, 0.04]], shown: [[-1, 0.6], [0, 0.2], [2, 0.15], [5, 0.3], [8.2, 1]], seen: { near: 2.2, wide: 0.6 }, mirrored: { near: 14, wide: 1.6 } },
    },
    haze: { most: 0.0004, from: 18, to: 5, mostGlare: 1.6, colours: [[1.03, 0.98, 0.92], [1, 0.98, 0.95], [0.98, 0.985, 1], [0.94, 0.98, 1.06], [0.91, 0.97, 1.1]] },
    dusk: [0.945, 1.006, 1.098],
    low: {
      ground: [[-0.6, 0.008, 0.0006, 1e-5], [0, 0.045, 0.008, 2e-4], [1, 0.117, 0.036, 0.002], [2, 0.193, 0.082, 0.008], [3, 0.264, 0.136, 0.024], [5, 0.385, 0.248, 0.077], [8, 0.517, 0.388, 0.18], [14, 0.671, 0.567, 0.361]],
      clouds: [[-3.2, 1e-4, 1e-6, 1e-6], [-2, 0.001, 5e-5, 1e-6], [-1.5, 0.008, 0.0006, 1e-5], [-1, 0.032, 0.0045, 1e-4], [-0.5, 0.068, 0.014, 5e-4], [0, 0.108, 0.03, 0.002], [1, 0.192, 0.08, 0.009], [2, 0.27, 0.144, 0.028], [3, 0.34, 0.21, 0.058], [5, 0.456, 0.33, 0.139], [8, 0.578, 0.47, 0.267], [14, 0.716, 0.634, 0.454], [25, 0.822, 0.766, 0.632]],
      cirrus: [[-4.5, 1e-4, 1e-6, 1e-6], [-3.5, 0.001, 5e-5, 1e-6], [-3, 0.01, 0.0012, 1e-5], [-2.5, 0.045, 0.007, 1e-4], [-2, 0.096, 0.022, 0.004], [-1, 0.14, 0.042, 0.007], [0, 0.165, 0.055, 0.009], [1, 0.19, 0.068, 0.013], [2, 0.23, 0.096, 0.026], [3, 0.3, 0.175, 0.075], [5, 0.52, 0.43, 0.29], [6.5, 0.643, 0.602, 0.503], [8, 0.696, 0.661, 0.576], [14, 0.802, 0.778, 0.719], [25, 0.879, 0.864, 0.826]],
    },
  },
  /** purity, at high sun, 1 keeps the pure blue of light scattered once, and lightPurity is the same for the light it gives and its reflections; duskPurity, more on the side of the sun, and duskLightPurity are both for a low sun. brightness puts the sky in the units of the sun, lift is its mean brightness as [height of the sun in degrees, value] below the upper end of byDay, as eyes hide how fast dusk falls, stars the light of the brightest ones, and isDrawnLast draws the sky after everything solid, so that what stands before it costs no sky */
  sky: { rayleigh: 1.2, haze: 0.005, brightness: 0.118, purity: 0.9, lightPurity: 0.48, duskPurity: 1.5, duskLightPurity: 0.6, lift: [[-14, 0.00004], [-9, 0.0007], [-6, 0.0045], [-3, 0.022], [0, 0.105], [5, 0.24], [10, 0.4], [14, 0.49]], stars: 0.05, isDrawnLast: true },
  /** Height of the clouds and size of their largest lumps in metres, width in pixels of the picture they are drawn into, and samples along each line of sight */
  clouds: {
    base: 1000,
    top: 1600,
    size: 2300,
    /** Metres of the largest lumps: whole cloud masses */
    masses: 3900,
    picture: 3072,
    steps: 72,
    /** Weights of large, middle and small lumps, and how much the finest ones eat into the rim */
    lumps: [0.7, 0.18, 0.12],
    fray: 0.8,
    /** Sunlight inside a cloud as pairs of share and loss: light that came straight, that was scattered a few times and many times; the last keeps undersides from going black */
    light: [[0.4, 1], [0.3, 0.2], [0.27, 0.02]],
    /** Colour of the light that the sky at dusk sends into a cloud, next to the brightness of that sky */
    dusk: [0.27, 0.36, 0.56],
    /** Share of the colour of a low sun that clouds keep in the light they throw on the ground and in reflections: eyes get used to it */
    lightPurity: 0.4,
    /** Share of the light of a low sun that open clouds show as [height, red, green, blue]: more would burn out to cream and pink */
    lowSun: [[-3, 1, 1, 1], [-1, 0.78, 0.8, 0.5], [0, 0.68, 0.62, 0.3], [2, 0.6, 0.38, 0.22], [3.5, 0.76, 0.62, 0.48], [6, 1, 1, 1]],
    /** Light from sky and ground around a cloud, at its foot and at its top */
    ambient: [0.95, 1.6],
    /** Colour of that light, for the green part of the sunlight above the clouds */
    surroundings: [0.062, 0.067, 0.075],
    /** Clouds against everything else */
    brightness: 1.3,
    /** Radiance of a closed cover for one unit of light on it, from the horizon to overhead */
    cover: [0.3, 0.45],
    /** Pixels by which the finished picture is softened, which takes out its grain */
    blur: 1,
  },
  /** Light of the city that comes from nowhere in particular, as [red, green, blue]: on every surface, in the sky overhead and at the horizon, and on the clouds. Guessed from the skies and unlit places of night photos; colour is the share of the daytime saturation that is left */
  night: { city: [0.0016, 0.00145, 0.0015], zenith: [0.0006, 0.0007, 0.00095], horizon: [0.0033, 0.0027, 0.0024], clouds: [0.0019, 0.0016, 0.0016], colour: 0.74 },
  /** Differences in strength between lamps, colours of the tram street and of renewed yard lamps with how many of them there are (one in ...), and the metres without a mapped lamp after which a yard gets a guessed one, 0 for none; the lamps above doors only add to the light that ground and walls pass on, with this power next to a road lamp and this radius in metres. warmth is how far lamps of one kind differ between warmer and colder. One in agedEvery of the small lamps is an old sodium one with the colour aged and the share agedPower of the light, 0 for none. With entrancesShine the lamps above doors are real lights with shadows, otherwise painted pools of light. A place is lit by perCell lamps at most, 1 to 8: each fades out where its light falls below that of the next one or below the share faintest of all lamplight there, and is whole again where it has fadesOver times that light more, so nothing ends in an edge and the faintest cost no reading of shadows. asLoop goes through them in a loop that ends after the last, instead of the same code perCell times */
  lamps: { spread: 0.35, warmth: 0.2, perCell: 6, asLoop: true, faintest: 0.04, fadesOver: 0.6, tram: '#ffc88c', renewed: '#f8f1e6', renewedEvery: 4, aged: '#ffbe84', agedEvery: 7, agedPower: 0.6, yardGap: 24, entrancePower: 0.07, entranceRadius: 10, entrancesShine: true },
  /** How street lamps spread their light, as real ones do: straight below them each sends the share below, sideways up to wide more, which is most at 60 to 70 degrees from straight down, so that each still lights the road 30 metres away; none leaves flatter than from, all of it steeper than to, both the sine of the angle below level, and it fades between the share ends of its radius and all of it. More light sideways makes the shadows of the second and third lamp stronger */
  lampBeam: { below: 0.36, wide: 1.3, from: 0.1, to: 0.36, ends: 0.75 },
  /** Leaves under a lamp, whose shadow maps do not know how light seeps through a crown: light left in the heart of a crown, how fast it fades on the way there, and light left on the side of the crown turned away */
  lampLeaves: { heart: 0.16, fade: 1.5, away: 0.3 },
  /** Streaks of lamplight on wet roads: their light, and how far they spread along and across the line of sight, as slopes */
  lampStreaks: { light: 40, up: 0.13, aside: 0.045 },
  /** Part of the mirrored light that rough ground keeps, next to a flat floor */
  gloss: { lawn: 0.3, paving: 0.35 },
  /** Lamplight passed on by ground and walls: its strength, the light on the ground at which half of it is lost again, so that avenues do not drown their houses, and the height in metres at which half is left */
  lampBounce: { strength: 0.17, half: 0.12, height: 12 },
  /** Radiance of a lit room and of lit rooms in far houses, the dimmest and the brightest home next to it, hours between which people go to bed, the share that stays up all night, the share of lit homes with only a television on; skipsUnseen works out shelves and counters only in shops and only where the line of sight ends at them */
  windows: { roomLight: 0.12, farRoomLight: 0.06, homes: [0.35, 1.9], bedtime: [21, 24.5], nightOwls: 0.15, televisions: 0.07, skipsUnseen: true },
  /** Unspecific houses and trees far outside the area: how many places for houses are tried, how many of them make a district, their distances in metres and the distance from which some are towers; 0 leaves them out */
  skyline: { blocks: 900, district: 9, from: 950, to: 2350, towersFrom: 1600, trees: 450, treesFrom: 1300, treesTo: 1750 },
  /** Share of their picked colour that walls keep: cream and brick were picked from photos in warm light, which makes them look yellower than they are, so they lose some, while red paint keeps all of it. Redness is how far a colour is redder than it is yellow, and red paint starts and ends in between these two. readsNoise takes faint clouds, gaps in joints and mirrored trees from a small picture instead of working them out per pixel; it gained nothing on the Intel chip */
  walls: { saturation: 0.7, redSaturation: 1, redness: [0.28, 0.4], readsNoise: false },
  /** Tone curve of the picture: light below the shoulder stays as it is and everything above is squeezed below white; fading is how soon very bright colours turn white */
  develop: { shoulder: 0.5, fading: 0.12 },
  /** Dry asphalt of yards, streets and the avenue as linear [red, green, blue], and how much darker damp makes it */
  asphalt: { yard: [0.172, 0.166, 0.151], street: [0.118, 0.115, 0.108], avenue: [0.045, 0.045, 0.044], damp: 0.45 },
  /** Exposure on open ground on a clear afternoon and by lamplight, how much more a closed cloud cover gets, whose sky may turn white, the most that shade may add, speed per second, how much more than the ground pale walls count, and what bright snow, by day and under lamps, the white sky of rain and the one over snow, each by day and at night, leave of the exposure */
  adaptation: { exposure: 0.42, exposureAtNight: 0.42, overcast: 1.15, most: 2.3, speed: 1.5, walls: 2, onSnow: 0.84, onSnowAtNight: 0.74, inBadWeather: 0.46, inBadWeatherAtNight: 0.85, underSnowClouds: 0.4, underSnowCloudsAtNight: 0.75 },
  /** What happens when date, time or weather change. The light of some hours of the day is made ahead, a piece per frame, and any time in between is mixed from it at once: turned and risen are the degrees that the sun may move between two such hours, all day and up or down at dusk, and rest the frames between two pieces of the hours that only refine it. restsAlways lets every hour rest like that, also the first half of them, on devices where a piece costs a frame or more; cloudPieces and shadePieces cut up the clouds and the sunlight in them, and pieceTime is the milliseconds that the processor spends on sunny ground per frame. shadowLag is the most degrees by which the wider shadow maps may be behind the sun for a frame or two. A change of the exposure by this many stops or of the sun by turn (in radians) counts in full when the picture collected over many frames has to make way */
  change: { turned: 10, risen: 1.5, rest: 2, restsAlways: false, cloudPieces: 6, shadePieces: 2, pieceTime: 3, shadowLag: 6, stops: 1, turn: 0.1 },
  /** Mean colours of ground and houses; sunnyFacades is the lit part of the houses in view, shadedFacades the sky light that the others pass on, again what light gains by going back and forth */
  bounce: { ground: '#7a7768', facades: '#b5aa96', sunnyFacades: 0.35, shadedFacades: 0.3, again: 1.3 },
  /** Light that lying snow gives back: the share of it on open ground and on roads with traffic, each for fresh snow, old snow and slush, and the colour of snow; walls is what shaded houses pass on in addition, cloudBase the share that a closed cloud cover sends down again. lamps is how much more lamplight comes back from fresh snow than from bare ground, and lampsOnLevel the same for what looks up, which snow lights only by way of walls; city how much brighter it makes the glow over the city at night, cityOnClouds the same again under a closed cover and cityInSnowfall in the heaviest snowfall, cityOnThings the share of this gain that reaches the streets, where real skies are far weaker than lamps; whiteSun how much of its colour the sunlight loses among snow, and shade the tint of the light on snow that the sun does not reach by day under an open sky */
  snowLight: { whiteSun: 0.5, shade: [0.87, 0.98, 1.16], open: [0.82, 0.55, 0.3], road: [0.4, 0.3, 0.2], colour: '#f4f8ff', walls: 0.7, cloudBase: 0.6, lamps: 3.2, lampsOnLevel: 1.6, city: 1.8, cityOnClouds: 2.1, cityInSnowfall: 1.9, cityOnThings: 0.45 },
  /** Shape of snow by day under a closed cover, which throws no shadows: how much light steep snow loses, how much it gains or loses by leaning to the side of the sun or away from it, how much darker corners get beside snow, the colours of its hollows and its tops, and how much of the shade of hollows is left out on cars and other things */
  dullSnow: { steep: 0.55, side: 0.3, corners: 0.35, hollow: [0.6, 0.63, 0.67], top: [0.84, 0.88, 0.925], onThings: 0.9 },
  /** Snow around trunks. wind is where it blows from, as [x, z] of length 1. bank is what it heaps to windward and hollow what it blows out behind: share of the depth, most and width in metres. climb is how high snow sticks up the bark, lee the share of it on the far side; shade is how much darker it gets right at the bark. band is up to where bark is all white, in depths of snow: below 0.7 it stays hidden in the snow near the walker; clinging the metres of loose snow above the ground's own, and gaps how far the blown stripe breaks up */
  trunkSnow: { wind: [-0.8, 0.6], bank: { share: 0.4, most: 0.12, width: 0.6 }, hollow: { share: 0.32, most: 0.09, width: 0.34 }, climb: { share: 0.25, most: 0.03, lee: 0.6 }, shade: 0.7, band: 0.5, clinging: 0.28, gaps: 0.16 },
  /** Shade that a crown throws on itself, worked out from how deep each leaf cluster lies in it: isDeep false is the older, flatter light. sun is how fast sunlight fades on the way in, farSide how much faster on the side away from the sun, least what is left of it; under is the share of sky light that leaves facing the ground lose */
  crownShade: { isDeep: true, sun: 0.4, farSide: 2, least: 0.04, under: 0.75 },
  /** Light that leaves let through */
  leafTint: '#fbf5c8',
  /** Metres covered around the walker by each shadow map, the last one covers the whole area; samples soften the edges; sharesNoise sends the changing noise of the edges once per picture instead of once per object */
  shadow: { reaches: [24, 90, 570], mapSizes: [2048, 2048, 4096], samples: 5, sharesNoise: true },
  /** Shadows of street lamps: step is off, near or all, and near and all the number of lamps around the walker that have them. Each has three small maps of half of mapSize pixels a side, and the nearest ones, as many as sharp says, three of mapSize besides; at 2 bytes per pixel (sharp + all / 4) * 3 * mapSize squared, 59.5 MB, all of it only at night. sharpSearch and search are the reads in a large and a small map that find what stands in the way, so that edges widen with the distance (0 for the same edges everywhere, which costs less and hardly shows in the coarse small maps), sharpSamples and samples those that soften its edge, the same numbers for both save branches, and glass is half the width of the light in metres, which makes the edges wide; real ones are wider and wash out the boughs. Each kind of lamp has its own width around it, and glassSpread is how far lamps of one kind differ */
  lampShadows: { step: 'all', near: 6, all: 48, sharp: 8, mapSize: 704, sharpSamples: 4, sharpSearch: 2, samples: 4, search: 0, glass: 0.07, glassSpread: 0.5 },
  /** Things that move: shadows on or off is whether they have any from the sun, for the nearest ones up to most and up to reach metres, and for mostPeople people within 40 m, who also hold off headlamps; contacts is the number of dark patches below them, one for each stiff part, and lights the number of movers whose lamps shine, for which the memory is taken at the start */
  movers: { shadows: 'on', most: 12, reach: 110, contacts: 32, lights: 4, mostPeople: 12 },
  /** Low beams of movers: power is that of one lamp in the units of roadLamp, reach the metres where it ends, near those within which it no longer grows, farthest how far from the walker lamps still shine, tail and brake the red light behind. warm are halogen lamps, cool are newer ones */
  moverLamps: { power: 90, reach: 38, near: 3, farthest: 75, tail: 0.5, brake: 2.5, warm: '#ffd9a8', cool: '#e6efff' },
  /** Dirt, leaks and repairs on walls: isOn false leaves every wall clean and skips the work for it; amount is how strong all of it is next to the usual */
  weathering: { isOn: true, amount: 1 },
  /** What keeps houses from looking like plastic. sheen is the share of mirrored light that rough walls keep, as their grains shade one another and houses stand in what they would mirror; 1 is a smooth wall under an open sky. unevenness is how much the tone of a wall changes within a few metres and along the ways of rain. The rest is for panes: sky is how far they mirror the whole sky and not only as much of it as lights the wall, lean how far each hangs out of line by day as a share of the most, and houses how much of the sunlit fronts across the street they show. sheen 1 and the others 0 are the older look */
  facades: { sheen: 0.3, unevenness: 1, sky: 1, lean: 0.35, houses: 1 },
  /** Metres up to which window frames and metal parts keep their fine parts, and from which on houses are drawn without window recesses, single bars and thin edges; Infinity switches this last version off */
  buildings: { fineDistance: 95, remoteDistance: 160 },
  /** isOn draws light houses from the build (scripts/cook-houses.mjs) and builds the full ones only around the visitor, see world/house-pages.ts. megabytes is the most that their lists take on the graphics chip, spare the share of it for gaps between pieces, late the metres beyond the reach up to which full houses stay, and first the metres around the visitor within which they must be there before the page is shown */
  housePages: { isOn: false, megabytes: 90, spare: 0.15, late: 15, first: 30 },
  /** isOn leaves out what stands behind houses. Houses and street parts are drawn by squares of cellSize metres, joined into at most mostRanges draw commands per material; a gap of up to widestGap triangles is drawn too rather than a further command. skipsStill does not sort the squares again in frames in which the eye neither moved nor turned; slicesCrowns also leaves out the simple trees around the town that are out of sight */
  culling: { isOn: true, skipsStill: true, slicesCrowns: true, cellSize: 35, mostRanges: 3, widestGap: 3000 },
  /** Closed bodies throw the shadows of the houses, with every detail near the walker only; off, walls and panes do it, and light falls through the gaps between them */
  houseShadows: { isClosed: true },
  /** Distances in metres where tree detail drops; isShared draws all shapes of a species with a few shared meshes instead of one for each shape and level; hasFineTwigs lets the shoots of close bare trees bend from bud to bud. pixels is the number of drawn pixels across one radian of the view that these distances are meant for: a picture with fewer brings all of them nearer by the same share, down to half, as each level is as coarse as its pixels allow, and 0 keeps the metres (phones: apply-phone-settings.ts). flatFrom is the distance from which the cards of the nearest leaves are drawn without their fold, with half the triangles, 0 for never; it only counts where isShared, and costs a third more indices for those leaves. packsCorners keeps the corners of leaf cards in 20 instead of 28 bytes, their places to about a millimetre. fitsCards makes each leaf card only as large as the leaves of its picture need (trees/leaf-boxes.ts), which looks the same and leaves about a sixth fewer pixels to cut out, a third fewer on conifers. closeFrom is the distance from which the nearest leaves are drawn with half as many cards, each larger by as much as keeps the cover, and with simpler wood (mesh-tree.ts), up to where the middle level begins; 0 for never, only where isShared, and it costs a third more corners for those leaves and half more for that wood. farShares brings the ends of the middle, far and distant levels nearer, as shares of their metres: [1, 1, 1] keeps them, and phones, which pay for every triangle, let each simpler level begin where its cards are about 20 pixels wide */
  trees: { near: 26, middle: 60, far: 160, distant: 280, mostVariants: 100, isShared: true, hasFineTwigs: false, pixels: 0, flatFrom: 0, packsCorners: false, fitsCards: false, closeFrom: 0, farShares: [1, 1, 1] },
  /** Ways to draw trees with less work, each on its own. leavesFirst finds the nearest leaves with a small material before any is lit, leavesLate draws all leaves after houses, cars and wood instead of before them, for chips that sort out hidden pixels only behind things drawn without holes, and leafAnisotropy is how many reads a leaf seen from the side may take, and leafMipBlend false reads one size of a leaf picture instead of mixing two. leafDepthBare builds that small material without the lights, which it carried along although it writes no colour (at night it worked out lamps and their shadows for every layer of leaves). leafBackCut leaves out leaf clusters on the far side of crowns from the far level on, which those in front hide almost always: 0 for none, 0.7 for those whose way out of the crown points away from the eye by more than a cosine of 0.3, about a third of them; crowns against the sky can get a little thinner. leafCoverMap gives that small material a picture of the opacity alone, a quarter of the bytes to read and 2.7 MB more per species. leavesSkipWalls lights leaves without the walls and small roofs beside them and without mirrored sky, leafSamples and twigSamples are the reads of a sun shadow (0 for as many as elsewhere). twigsByCorner works out sky light and haze of twigs once per corner, twigsSkipFaint drops pixels of twigs that nobody could see before they are lit, twigsBranch and barkBranches skip noise, frost and snow where there are none.
   * The rest only shows where the time goes and spoils the picture: flat colours without any light, parts that are not drawn, wood without frost and snow, and trees without the light of street lamps */
  treeCost: { leavesFirst: true, leavesLate: false, leafAnisotropy: 4, leafMipBlend: true, leafDepthBare: true, leafBackCut: 0, leafCoverMap: false, leavesSkipWalls: true, leafSamples: 3, twigSamples: 3, twigsByCorner: true, twigsSkipFaint: true, twigsBranch: true, barkBranches: true, flatLeaves: false, flatTwigs: false, flatBark: false, hidesLitLeaves: false, hidesTwigs: false, woodHasSnow: true, skipsLamps: false },
  /** Ways to draw the ground with less work, each on its own; phones turn them on in apply-phone-settings.ts, because none is timed on other chips. storesTone keeps one number per pixel of a ground scan instead of four, as only its brightness is ever used (at loading), and anisotropy is how many reads a scan seen from the side may take (at loading; the speed test loads the scans again for it). skipsUnused reads the soil map and the kerbs, and works out the lawn, the repairs and the lanes, only at pixels that show them. skipsLevelWalls leaves out the eight reads of the walls around a place wherever the ground is not steep enough for any of them to count; the relief of the scans made every pixel read them. readsNoise takes the noise of roads and paving from one more layer of the scans, one read each instead of four whole-number hashes (seven of them per pixel of asphalt); it needs storesTone, lays cracks and stains elsewhere, and is off until a phone has timed it (&steps=main).
   * shadowSamples is the number of reads that soften the edge of the sun's shadow on the ground, 0 for shadow.samples; fewer leave more grain to the picture collected over time.
   * The rest only shows where the time goes and spoils the picture: the ground without the shade of small roofs and without a look at the walls around (skipsShelters), with one even light in place of all that comes from sky, houses and lamps around (hidesAmbient), without its scans, without its noise, and in one flat colour without any of it */
  groundCost: { storesTone: false, anisotropy: 8, skipsUnused: false, skipsLevelWalls: false, readsNoise: false, shadowSamples: 0, skipsShelters: false, hidesAmbient: false, hidesScans: false, hidesNoise: false, isFlat: false },
  /** Draws distant trees as pictures that were taken of them from all sides, one layer instead of many; only laptops need it, see detail-parts.ts. from is the distance in metres where they take over (only where trees.isShared), steepest the sine of the angle from which a camera above sees real trees again, directions the sides that are drawn, texel the metres that a pixel covers */
  farTrees: { isOn: false, onlyLeafy: true, from: 110, steepest: 0.25, directions: 8, texel: 0.13 },
  /** How dense the lawn around the walker is, one of world/grass/grass-steps.ts: phone, light, medium or dense */
  grass: { step: 'medium' },
  /** Curled leaves around the walker in autumn: how many, over the ones painted on the ground, and up to how many metres away; and those that the wind moves within reach metres */
  litter: { count: 9000, radius: 6, flying: 2000, reach: 16, fluff: 450 },
  /** Fine things in motion: isFollowed shows twigs, leaves and mesh fences from the new frame alone while they move, leastPixels is the least width of a wire in drawn pixels */
  thinLines: { isFollowed: true, leastPixels: 1.5 },
  /** Temporal upscaling of our own (rendering/fine-upscaler.ts) in place of that of three.js, for pictures of which only a share is drawn; isFine switches it on, and all else is read every frame. weight is the least that a new sample counts for in the shown pixel it falls on (one over the number of samples that a pixel collects), less the farther it is away and nothing at reach shown pixels; between is what it gains where the collected picture lands between its pixels and moving what it gains at fastPace. The collected colour may differ from the mean around by widest times the spread while the picture stands and by tightest times at fastPace shown pixels per frame. lobe is how much samples between one and two reaches away count against the pixel, which sharpens what is collected. thinNew is the share of the new frame in twigs, leaves and fences that move, 1 as without isFine. perPixel is the number of shifts of the camera per shown pixel, sharpens how much stronger the last sharpening gets per halving of the drawn width, and lines the least width of twigs and wires as a share of a drawn pixel, which is never less than a shown one: below 1 single frames show them broken and only the collected picture is whole, so it holds only while the camera stands */
  upscaling: { isFine: false, weight: 0.04, reach: 1, between: 0.15, moving: 0.03, lobe: 0, widest: 2.5, tightest: 1, fastPace: 2, thinNew: 1, perPixel: 8, sharpens: 0.35, lines: 0.7 },
  /** Glow of the finished picture. Light after exposure (1 is white) where it begins, how softly it grows and the most it reaches; its share that spreads and how wide, by day and at night: a low sun must not veil the houses before it; what a glint in snow is worth; how much more rain or snowfall and mist scatter */
  glow: { from: 1.6, fromAtNight: 0.6, softness: 0.5, most: 5, mostAtNight: 20, strength: 0.12, strengthAtNight: 0.18, radius: 0.5, glints: 300, inRain: 0.5, inHaze: 0.5 },
  /** Most pixels per point of the screen, pixels across a ground scan and any other texture, and the costly finishing steps; velocityByCorner works out once per corner of a triangle where it is in the picture now and was before, which every pixel of every material did with four matrix products (rendering/move-velocity-to-corners.ts; read at the start), hasSharpHistory keeps upscaling sharp in motion, forgetsMovers starts the upscaling anew where a tram has just gone, which otherwise leaves its colours in the leaves behind, hasSparkle lets snow glitter in the sun and under lamps, skipsHidden works out only the layers of the ground that show, blendsByHeight lets stones and blades decide where lawn and soil meet, hasGroundLast draws the costly ground after houses, trees and cars, which hide much of it, occlusionSamples is the number of samples that find the dark corners (three.js reads the depth about twice as often), occlusionEvery draws them anew only in every so many frames and shows the last ones in between, which lag behind by that much while the walker moves, sparesDepth leaves out the depth buffers of the finishing steps, which nothing reads, scale is the share of the shown width and height that is drawn for the pictures of scripts, while visitors get what they chose in the settings, at first all of it; if they let it follow the speed, frameBudget is the most milliseconds per frame for the graphics chip; no new frame is drawn while mostWaiting frames wait for the chip (0 for no limit), so that the picture answers sooner; packs keeps the pictures of cars, scanned surfaces and drawn sheets on the graphics chip as blocks of a quarter of the bytes, where the chip reads such blocks (BC on computers, ASTC and EAC on phones: textures/find-blocks.ts); halvesVehicles leaves out the largest size of the pictures of cars */
  picture: { pixelRatio: 1.5, groundPixels: 1024, texturePixels: 1024, packs: true, halvesVehicles: false, velocityByCorner: true, hasOcclusion: true, hasGlow: true, hasUpscaling: true, smoothing: 'temporal', hasSharpHistory: true, forgetsMovers: true, hasSparkle: true, skipsHidden: true, blendsByHeight: true, hasGroundLast: true, occlusionSamples: 16, occlusionEvery: 1, sparesDepth: true, scale: 1, frameBudget: 14, mostWaiting: 2 },
  /** Work of the page itself. skipsUnchanged finds a change of the sun, the weather or a texture once per pass and lets three.js look again only at the objects that read it, instead of comparing every value of every object in every pass; what belongs to one object alone is still compared for each. readsMarks reads the notes of three.js about which node it called in this pass already, instead of asking it node by node. skipsSameGeometry asks three.js about the lists of a geometry only when one of them has another version, was replaced or was thrown away. skipsInstanceCopy leaves out the copy of all places of an InstancedMesh (every tree shape, every kind of lamp) that three.js makes after each draw for the frame after, while the places have not changed. checksSkipped lets three.js look at every skipped object after all and notes in quietRefresh.missed what it would have sent, for trying out. See rendering/quiet-refresh.ts. joinsSubmits hands the passes of a frame to the chip together where nothing is written in between (rendering/join-submits.ts); it is off until a phone has timed it, try it with ?set={"page":{"joinsSubmits":true}} */
  page: { skipsUnchanged: true, readsMarks: true, skipsSameGeometry: true, skipsInstanceCopy: true, checksSkipped: false, joinsSubmits: false },
  /** Ways to find the dark corners with less work, see rendering/lean-corners.ts; phones are to turn them on once a phone has timed them. isLean is the project's own version of the step of three.js with the same samples and less arithmetic for each, which the others need. levels (0 to 4) lets samples far from their pixel read depth pictures of a half to a sixteenth of the width; slices is the number of directions around a pixel, 0 for the 3 of three.js, and 2 takes a third of the reads and leaves more grain to the frames that follow. follows moves the corners along with the picture in the frames in which picture.occlusionEvery shows old ones */
  corners: { isLean: false, levels: 0, slices: 0, follows: false },
  /** Parts of the weather that can be left out; one that is off leaves no work in the materials, and the settings that ask for it change only clouds, haze and mist */
  weather: { hasSnow: true, hasWetness: true, hasLeaves: true },
  /** Driving cars: isOn makes them at all, density is their number against the usual one for the hour and the weather; they come once the place can be walked */
  traffic: { isOn: true, density: 1 },
  /** People in the streets: isOn makes them at all, share is their number against the usual one, reach the metres up to which each mesh level is drawn and most how many of each there are at once, atlasPixels the width of the picture of their clothes; they come once the place can be walked, and their shadows from the maps of moving things */
  people: { isOn: true, share: 1, atlasPixels: 3072, reach: [8, 25, 60, 200], most: [4, 12, 24, 40], takesShadows: true },
  /** Prints of everybody who walks: pixels across their picture, metres from its middle to its edge, steps that are remembered while the page is open, and steps drawn at once */
  prints: { isOn: true, pixels: 2048, reach: 15.36, most: 32768, drawn: 5000 },
  /** Water shows the mirrored picture instead of only the sky; needs hasOcclusion, whose normals it reads */
  water: { hasMirror: true },
  /** Look of the picture at the start, one of src/looks/looks.ts, and settings that replace its own, such as amount, size, colours and strength */
  look: { name: 'realistic' },
  /** Samples per pixel that smooth the edges in the views for checking and in the wireframe */
  viewModes: { samples: 4 },
  /** Trams that run */
  trams,
  /** place is where a visit begins, looking down a little so that the open panel of a phone hides neither street nor cars, and scene, a name in weather/weather-scenes.ts, what it shows, unless the address asks for something else; view is the viewpoint for measurements, counted from 1. The rest prepares all materials while loading, and calculates trees and clouds beside the page, each kind of work with at most mostWorkers workers. endsWorkers ends each as soon as it has nothing to do, which gives its memory back, instead of after the start */
  start: { ...place.start, hasWarmUp: true, hasWorkers: true, compilesEarly: true, warmsShapes: true, keeps: false, mostWorkers: 6, endsWorkers: false },
  player: { eyeHeight: 1.7, walkSpeed: 2.2, runSpeed: 7, radius: 0.35 },
  /** Fixed viewpoints (keys 1-6) so experiments can be compared from the same spots */
  views: place.views,
}
