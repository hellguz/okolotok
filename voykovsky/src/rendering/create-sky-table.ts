import { config } from '../config'
import { betweenMarks } from '../environment/between-marks'
import { skyTable } from './sky-table'

/** Kilometres from the middle of the earth to its ground and to the end of the air, and the height of the eye above the ground */
const [ground, end, eye] = [6371, 6471, 0.1]
/** What a kilometre of air at the ground scatters, what one of ozone swallows, and what the finished colours are weighed by for brightness */
const molecules = [0.0074, 0.0136, 0.0305]
const ozone = [0.0031, 0.0021, 0.00015]
const eyes = [0.2126, 0.7152, 0.0722]
/** Dust and drops at the ground: what a kilometre scatters, the share of the lost light that this is, and how strongly forwards it goes */
const dust = { scattered: [0.0052, 0.0065, 0.0083], share: 0.9, forwards: 0.74 }
/** Kilometres above which a third of air and of dust is left */
const [thinAir, thinDust] = [8, 1.3]
/** Sizes of the tables made on the way, and samples along a line of sight */
const [heights, suns, viewSteps, sunSteps] = [32, 256, 40, 32]
const oftenSizes = { heights: 12, suns: 48, turns: 6, rises: 8, steps: 16 }

type Table = Float32Array
interface Place { at: number; below: number; down: number; aside: number }

/** Where the last look into the two tables was, kept so that the many samples leave no rubbish behind */
const [sunPlace, oftenPlace]: Place[] = [{ at: 0, below: 0, down: 0, aside: 0 }, { at: 0, below: 0, down: 0, aside: 0 }]

/**
 * Light of the cloudless sky as [red, green, blue] for every direction and height of the sun, see sky-table.ts.
 * At a low sun it is worked out from what air, dust and ozone do to sunlight, with the shadow of the earth in it; config.sky.lift then says how bright it is, as eyes hide how fast dusk falls. Higher up the model of Preetham takes over.
 */
export function createSkyTable() {
  const through = createThroughAir()
  const scattered = createScatteredOften(through)
  const picture = new Float32Array(skyTable.turns * skyTable.rises * skyTable.suns * 3)
  const slice = skyTable.turns * skyTable.rises * 3
  for (let s = 0; s < skyTable.suns; s++) {
    const elevation = skyTable.elevationAt(s / (skyTable.suns - 1))
    fillSlice({ colours: picture.subarray(s * slice, (s + 1) * slice), elevation, through, scattered })
  }
  return picture
}

function fillSlice({ colours, elevation, through, scattered }: { colours: Table; elevation: number; through: Table; scattered: Table }) {
  const { turns, rises } = skyTable
  const { lift, duskPurity } = config.sky
  const [from, to] = config.sun.byDay
  const angle = (elevation * Math.PI) / 180
  const sun = [Math.cos(angle), Math.sin(angle)]
  const day = ease((elevation - from) / (to - from))
  const colour = [0, 0, 0]
  let [mean, weights] = [0, 0]
  if (day < 1) {
    for (let r = 0; r < rises; r++) {
      const height = riseAt(r)
      for (let t = 0; t < turns; t++) {
        const at = (r * turns + t) * 3
        followSight({ colour, from: ground + eye, up: Math.sin(height), facing: findFacing({ height, turn: turnAt(t), sun }), sun: sun[1], steps: viewSteps, through, scattered })
        const weight = Math.sin(height) * Math.cos(height) * (r + 0.5) * (t === 0 || t === turns - 1 ? 0.5 : 1)
        weights += weight
        for (let c = 0; c < 3; c++) {
          colours[at + c] = colour[c]
          mean += colour[c] * eyes[c] * weight
        }
      }
    }
  }
  const strength = day < 1 ? (betweenMarks({ marks: lift, at: elevation }) * weights) / mean : 0
  for (let r = 0; r < rises; r++) {
    const height = riseAt(r)
    for (let t = 0; t < turns; t++) {
      const at = (r * turns + t) * 3
      // away from the sun the colours are paler
      const pure = 1 + (duskPurity - 1) * (0.5 + 0.5 * Math.cos(turnAt(t)))
      const grey = colours[at] * eyes[0] + colours[at + 1] * eyes[1] + colours[at + 2] * eyes[2]
      if (day > 0) findDay({ colour, up: Math.sin(height), facing: findFacing({ height, turn: turnAt(t), sun }), sun: sun[1] })
      for (let c = 0; c < 3; c++) colours[at + c] = Math.max(grey + (colours[at + c] - grey) * pure, 0) * strength * (1 - day) + (day > 0 ? colour[c] * day : 0)
    }
  }
}

/** Rows and columns are closer together at the horizon and near the sun */
function riseAt(row: number) {
  return (Math.PI / 2) * (row / (skyTable.rises - 1)) ** 2
}

function turnAt(column: number) {
  return Math.PI * (column / (skyTable.turns - 1)) ** 2
}

function findFacing({ height, turn, sun }: { height: number; turn: number; sun: number[] }) {
  return Math.cos(height) * Math.cos(turn) * sun[0] + Math.sin(height) * sun[1]
}

/** Light that the air along a line of sight sends back, for a sun of strength 1; scattered holds what comes from all around, without it only light straight from the sun counts */
function followSight({ colour, from, up, facing, sun, steps, through, scattered }: { colour: number[]; from: number; up: number; facing: number; sun: number; steps: number; through: Table; scattered: Table | undefined }) {
  const reach = findEnd({ from, up })
  const lost = [0, 0, 0]
  const byAir = scattered ? (3 / (16 * Math.PI)) * (1 + facing * facing) : 1 / (4 * Math.PI)
  const byDust = scattered ? spreadDust(facing) : 1 / (4 * Math.PI)
  colour.fill(0)
  let before = 0
  for (let i = 0; i < steps; i++) {
    // short steps in the dense air close by
    const after = reach * ((i + 1) / steps) ** 2
    const way = (before + after) / 2
    const length = after - before
    before = after
    const distance = Math.sqrt(from * from + way * way + 2 * from * way * up)
    const height = Math.max(distance - ground, 0)
    // height of the sun over there: the direction stays, the ground turns away; facing already holds the turn
    const sunThere = (from * sun + way * facing) / distance
    const [air, low] = [Math.exp(-height / thinAir), Math.exp(-height / thinDust)]
    const ozoneThere = Math.max(1 - Math.abs(height - 25) / 15, 0)
    placeIn({ place: sunPlace, rows: heights, columns: suns, height, sun: sunThere })
    if (scattered) placeIn({ place: oftenPlace, rows: oftenSizes.heights, columns: oftenSizes.suns, height, sun: sunThere })
    for (let c = 0; c < 3; c++) {
      const sent = molecules[c] * air
      const haze = dust.scattered[c] * low
      const loss = sent + haze / dust.share + ozone[c] * ozoneThere
      const direct = readTable({ table: through, place: sunPlace, c })
      const often = scattered ? readTable({ table: scattered, place: oftenPlace, c }) : 0
      const kept = Math.exp(-lost[c] - (loss * length) / 2)
      colour[c] += (direct * (sent * byAir + haze * byDust) + often * (sent + haze)) * kept * length
      lost[c] += loss * length
    }
  }
}

function spreadDust(facing: number) {
  const g = dust.forwards
  return ((3 / (8 * Math.PI)) * (1 - g * g) * (1 + facing * facing)) / ((2 + g * g) * (1 + g * g - 2 * g * facing) ** 1.5)
}

/** Length of a line until it leaves the air or meets the ground */
function findEnd({ from, up }: { from: number; up: number }) {
  const toGround = ground * ground - from * from * (1 - up * up)
  if (up < 0 && toGround > 0) return Math.max(-from * up - Math.sqrt(toGround), 0)
  return -from * up + Math.sqrt(end * end - from * from * (1 - up * up))
}

/** Share of sunlight that reaches a height, 0 in the shadow of the earth */
function createThroughAir() {
  const table = new Float32Array(heights * suns * 3)
  for (let h = 0; h < heights; h++) {
    const from = ground + heightAt({ row: h, rows: heights })
    for (let s = 0; s < suns; s++) {
      const up = sunAt({ column: s, columns: suns })
      const lowest = -Math.sqrt(Math.max(1 - (ground / from) ** 2, 0))
      const reach = -from * up + Math.sqrt(end * end - from * from * (1 - up * up))
      const lost = [0, 0, 0]
      for (let i = 0; i < sunSteps; i++) {
        const way = (reach * (i + 0.5)) / sunSteps
        const height = Math.max(Math.sqrt(from * from + way * way + 2 * from * way * up) - ground, 0)
        for (let c = 0; c < 3; c++) lost[c] += ((molecules[c] * Math.exp(-height / thinAir) + (dust.scattered[c] / dust.share) * Math.exp(-height / thinDust) + ozone[c] * Math.max(1 - Math.abs(height - 25) / 15, 0)) * reach) / sunSteps
      }
      // the sun is a disc and the air bends its light
      const seen = ease((up - lowest + 0.012) / 0.014)
      for (let c = 0; c < 3; c++) table[(h * suns + s) * 3 + c] = Math.exp(-lost[c]) * seen
    }
  }
  return table
}

/** Light that has been scattered twice and more, the same from all sides, as Hillaire estimates it */
function createScatteredOften(through: Table) {
  const table = new Float32Array(oftenSizes.heights * oftenSizes.suns * 3)
  const [colour, white] = [[0, 0, 0], new Float32Array(3)]
  for (let h = 0; h < oftenSizes.heights; h++) {
    const from = ground + heightAt({ row: h, rows: oftenSizes.heights })
    for (let s = 0; s < oftenSizes.suns; s++) {
      const sun = sunAt({ column: s, columns: oftenSizes.suns })
      const level = Math.sqrt(1 - sun * sun)
      const [twice, again] = [[0, 0, 0], [0, 0, 0]]
      for (let r = 0; r < oftenSizes.rises; r++) {
        const up = ((r + 0.5) / oftenSizes.rises) * 2 - 1
        for (let t = 0; t < oftenSizes.turns; t++) {
          const facing = up * sun + Math.sqrt(1 - up * up) * level * Math.cos((Math.PI * (t + 0.5)) / oftenSizes.turns)
          followSight({ colour, from, up, facing, sun, steps: oftenSizes.steps, through, scattered: undefined })
          measureWhite({ white, from, up })
          for (let c = 0; c < 3; c++) {
            twice[c] += colour[c] / (oftenSizes.rises * oftenSizes.turns)
            again[c] += white[c] / (oftenSizes.rises * oftenSizes.turns)
          }
        }
      }
      for (let c = 0; c < 3; c++) table[(h * oftenSizes.suns + s) * 3 + c] = twice[c] / (1 - again[c])
    }
  }
  return table
}

/** Share of light that the air along a line sends on when it is lit evenly from all sides */
function measureWhite({ white, from, up }: { white: Float32Array; from: number; up: number }) {
  const reach = findEnd({ from, up })
  const lost = [0, 0, 0]
  white.fill(0)
  for (let i = 0; i < oftenSizes.steps; i++) {
    const way = (reach * (i + 0.5)) / oftenSizes.steps
    const height = Math.max(Math.sqrt(from * from + way * way + 2 * from * way * up) - ground, 0)
    const low = Math.exp(-height / thinDust)
    for (let c = 0; c < 3; c++) {
      const sent = molecules[c] * Math.exp(-height / thinAir) + dust.scattered[c] * low
      const loss = ((sent + ozone[c] * Math.max(1 - Math.abs(height - 25) / 15, 0)) * reach) / oftenSizes.steps
      white[c] += ((sent * reach) / oftenSizes.steps) * Math.exp(-lost[c] - loss / 2)
      lost[c] += loss
    }
  }
}

function heightAt({ row, rows }: { row: number; rows: number }) {
  return (end - ground) * (row / (rows - 1)) ** 2
}

/** Sine of the height of the sun, closest together at the horizon */
function sunAt({ column, columns }: { column: number; columns: number }) {
  const side = (column / (columns - 1)) * 2 - 1
  return Math.sign(side) * side * side
}

/** Finds the place of a height and a sun in a table, for readTable() */
function placeIn({ place, rows, columns, height, sun }: { place: Place; rows: number; columns: number; height: number; sun: number }) {
  const y = Math.min(Math.sqrt(height / (end - ground)), 1) * (rows - 1)
  const x = (Math.sign(sun) * Math.sqrt(Math.abs(sun)) * 0.5 + 0.5) * (columns - 1)
  const [row, column] = [Math.min(Math.floor(y), rows - 2), Math.min(Math.max(Math.floor(x), 0), columns - 2)]
  place.at = (row * columns + column) * 3
  place.below = columns * 3
  place.down = y - row
  place.aside = x - column
}

function readTable({ table, place: { at, below, down, aside }, c }: { table: Table; place: Place; c: number }) {
  const i = at + c
  return (table[i] * (1 - aside) + table[i + 3] * aside) * (1 - down) + (table[i + below] * (1 - aside) + table[i + below + 3] * aside) * down
}

/** The sky at a high sun after Preetham, without the power 1.5 that the version of three.js adds for looks */
function findDay({ colour, up, facing, sun }: { colour: number[]; up: number; facing: number; sun: number }) {
  const { rayleigh, haze, brightness } = config.sky
  const mass = 1 / (up + 0.02739 / (up * (up * 26 + 18.6) + 1))
  const sunMass = 1 / Math.sqrt(Math.max(sun, 0) ** 2 + 0.004)
  const strength = 1000 * Math.max(1 - Math.exp((Math.acos(sun) - 1.6110731556870734) / 1.5), 0)
  const air = Math.max(rayleigh + Math.min(Math.exp(sun), 1) - 1, 0)
  const forwards = (0.36 / (4 * Math.PI)) / Math.max(1.64 - 1.6 * facing, 1e-4) ** 1.5
  const spread = (3 / (16 * Math.PI)) * (1 + (facing * 0.5 + 0.5) ** 2)
  for (let c = 0; c < 3; c++) {
    const [byAir, byDust] = [preetham.molecules[c] * air, preetham.dust[c] * haze]
    const lost = Math.exp(-byAir * 8400 * mass - byDust * 1250 * mass)
    const share = (strength * Math.exp(-preetham.ozone[c] * 0.016 * sunMass) * (byAir * spread + byDust * forwards)) / (byAir + byDust)
    const sent = Math.max(share * (1 - lost), 0) * (1 + (Math.sqrt(share * lost) - 1) * Math.min(1 - sun, 1) ** 5) ** (2 / 3)
    colour[c] = (sent ** 1.5 + 0.1 * lost) ** (2 / 3) * brightness
  }
}

/** Numbers of the SkyMesh of three.js */
const preetham = {
  molecules: [5.804542996261093e-6, 1.3562911419845635e-5, 3.0265902468824876e-5],
  dust: [0.451084, 0.681483, 1].map((share) => share * 0.434 * 0.4e-17 * 4.0790479543861094e14),
  ozone: [0.3125, 1, 0.04375],
}

function ease(share: number) {
  const x = Math.min(Math.max(share, 0), 1)
  return x * x * (3 - 2 * x)
}
