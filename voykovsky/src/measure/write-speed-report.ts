import { controlName, type SpeedFrame, type SpeedSample, type SpeedView } from './speed-sample'

/** Its shadow passes are the ones that the untouched picture does not have */
const shadowStep = 'shadows'
const legend = [
  'ms per frame, medians. gap: from frame to frame. chip: on the graphics chip, first pass to end of last (timestamps; - if the chip has none). js: page before drawing + three.js drawing. wait: until the chip had finished after the page was done.',
  'dgap, dchip: step minus the mean of the untouched pictures before and after it. tri: million triangles without indirect draws (trees). Steps hide things only from the picture, not from kept shadow maps.',
  'passes: in the order in which three.js begins them, so the screen comes first although it is drawn last; behind the bar the same pass in steps that draw fewer pixels.',
]

/** The table of a speed test as lines of text; seconds is how long it ran, and listed are the steps whose passes are listed one by one, after those of the untouched picture */
export function writeSpeedReport({ facts, views, seconds, listed }: { facts: string[]; views: SpeedView[]; seconds: number; listed: string[] }) {
  return [`speed test, ${Math.round(seconds)} s`, ...facts, ...legend, ...views.flatMap((view) => writeView({ view, listed }))]
}

function writeView({ view: { name, x, z, trees, samples }, listed }: { view: SpeedView; listed: string[] }) {
  const controls = samples.filter(({ step }) => step === controlName)
  const all: SpeedSample = { step: controlName, frames: controls.flatMap(({ frames }) => frames) }
  return [
    `== view ${name} x ${x.toFixed(0)} z ${z.toFixed(0)} · tree triangles by indirect draws ${trees.all.toFixed(2)}M, leaves ${trees.leaves.toFixed(2)}M of them`,
    `untouched in order, gap: ${controls.map(({ frames }) => Math.round(findMedian(frames.map(({ gap }) => gap)))).join(' ')}`,
    `untouched in order, chip: ${controls.map(({ frames }) => write(findChip(frames), 0)).join(' ')}`,
    'step gap chip js wait dgap dchip tri draws frames',
    writeSample({ sample: all, before: undefined, after: undefined }),
    ...samples.flatMap((sample, i) => (sample.step === controlName ? [] : [writeSample({ sample, before: samples[i - 1], after: samples[i + 1] })])),
    ...writeLeaves(samples),
    ...writePasses({ control: all, samples, listed }),
  ]
}

function writeSample({ sample, before, after }: { sample: SpeedSample; before: SpeedSample | undefined; after: SpeedSample | undefined }) {
  const { step, frames } = sample
  const [gap, chip] = [findMedian(frames.map(({ gap }) => gap)), findChip(frames)]
  const around = [before, after].flatMap((one) => (one ? [one.frames] : []))
  const usualGap = findMean(around.map((frames) => findMedian(frames.map(({ gap }) => gap))))
  const usualChip = findMean(around.flatMap((frames) => findChip(frames) ?? []))
  const js = `${write(findMedian(frames.map(({ update }) => update)))}+${write(findMedian(frames.map(({ draw }) => draw)))}`
  const wait = findMedian(frames.flatMap(({ wait }) => wait ?? []))
  const differences = around.length > 0 ? `${write(gap - usualGap)} ${write(chip === undefined || Number.isNaN(usualChip) ? undefined : chip - usualChip)}` : '· ·'
  return `${step} ${write(gap)} ${write(chip)} ${js} ${write(frames.some(({ wait }) => wait !== undefined) ? wait : undefined)} ${differences} ${findMean(frames.map(({ triangles }) => triangles / 1e6)).toFixed(2)} ${Math.round(findMean(frames.map(({ draws }) => draws)))} ${frames.length}`
}

/** Steps that draw trees with other triangles than the untouched picture */
function writeLeaves(samples: SpeedSample[]) {
  const changed = samples.flatMap(({ step, leaves }) => (leaves === undefined ? [] : [`${step} ${leaves.toFixed(2)}`]))
  return changed.length > 0 ? [`leaf triangles in millions, both passes: ${changed.join(', ')}`] : []
}

/** Every pass that most frames of the untouched picture have, with the same pass of the listed steps behind it, found by its name, or by its place where a step draws into other sizes or formats; then what only some frames draw, such as the light of other hours that is made ahead, and the passes that only the shadow step has */
function writePasses({ control, samples, listed }: { control: SpeedSample; samples: SpeedSample[]; listed: string[] }) {
  const all = sumPasses(control.frames)
  if (all.length === 0) return []
  const usual = all.filter(({ isUsual }) => isUsual)
  const rare = all.filter(({ isUsual }) => !isUsual)
  const others = listed.map((name) => ({ name, passes: sumPasses(samples.find(({ step }) => step === name)?.frames ?? []).filter(({ isUsual }) => isUsual) })).filter(({ passes }) => passes.length >= usual.length)
  // a step may add passes of its own, such as the small depth pictures of the dark corners; they count in its sum and are named below
  const added = others.flatMap(({ name, passes }) => passes.filter((pass) => !usual.some((one) => one.name === pass.name)).map((pass) => `${name} ${shorten(pass.name)} ${write(pass.time, 2)}`))
  const shadows = sumPasses(samples.find(({ step }) => step === shadowStep)?.frames ?? []).filter(({ name }) => !all.some((pass) => pass.name === name))
  return [
    `passes in order: target, ms untouched | ${others.map(({ name }) => name).join(' ')}`,
    ...usual.map(({ name, time }, i) => `${i + 1} ${shorten(name)} ${write(time, 2)} | ${others.map(({ passes }) => write((passes.find((pass) => pass.name === name) ?? passes[i]).time, 2)).join(' ')}`),
    `sum ${write(findSum(usual.map(({ time }) => time)), 2)} | ${others.map(({ passes }) => write(findSum(passes.map(({ time }) => time)), 2)).join(' ')}`,
    ...(rare.length > 0 ? [`in fewer than half of the untouched frames: ${rare.length} passes, together ${write(findSum(rare.map(({ time }) => time)), 2)} ms per frame, the largest ${rare.toSorted((a, b) => (b.time ?? 0) - (a.time ?? 0)).slice(0, 3).map(({ name, time }) => `${shorten(name)} ${write(time, 2)}`).join(', ')}`] : []),
    ...(added.length > 0 ? [`passes that a step adds: ${added.join(', ')}`] : []),
    ...(shadows.length > 0 ? [`only in ${shadowStep}: ${shadows.map(({ name, time }) => `${shorten(name)} ${write(time, 2)}`).join(', ')}`] : []),
  ]
}

/** Mean milliseconds per frame of each pass, named by its target and its turn among the passes with that target, in the order of their first frame; time is undefined where the chip cannot be timed, and isUsual says that at least half of the frames have the pass */
function sumPasses(frames: SpeedFrame[]) {
  const sums = new Map<string, { time: number | undefined; count: number }>()
  for (const { passes } of frames) {
    const turns = new Map<string, number>()
    for (const { name, time } of passes) {
      const turn = (turns.get(name) ?? 0) + 1
      turns.set(name, turn)
      const key = turn > 1 ? `${name} (${turn})` : name
      const sum = sums.get(key) ?? { time: 0, count: 0 }
      sum.time = time === undefined || sum.time === undefined ? undefined : sum.time + time / frames.length
      sum.count++
      sums.set(key, sum)
    }
  }
  return [...sums].map(([name, { time, count }]) => ({ name, time, isUsual: count * 2 >= frames.length }))
}

function shorten(name: string) {
  return name.replaceAll('float', 'f').replaceAll('unorm', '')
}

function findChip(frames: SpeedFrame[]) {
  const times = frames.flatMap(({ chip }) => chip ?? [])
  return times.length > 0 ? findMedian(times) : undefined
}

function findSum(values: (number | undefined)[]) {
  return values.some((value) => value === undefined) ? undefined : values.reduce<number>((sum, value) => sum + (value ?? 0), 0)
}

function findMean(values: number[]) {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function findMedian(values: number[]) {
  return values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0
}

function write(value: number | undefined, digits = 1) {
  return value === undefined ? '-' : value.toFixed(digits)
}
