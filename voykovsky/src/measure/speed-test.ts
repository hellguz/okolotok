import { EqualDepth, Mesh, Vector3, type Material, type Object3D, type PerspectiveCamera, type Texture, type WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import type { SceneLayers } from '../layers/scene-layers'
import { leafPasses } from '../materials/leaf-passes'
import { mipBias } from '../materials/mip-bias'
import type { Place, Walker } from '../player/walker'
import type { AdaptivePicture } from '../rendering/adaptive-picture'
import type { Lighting } from '../rendering/lighting'
import type { ScaledPipeline } from '../rendering/scaled-pipeline'
import type { Forest } from '../trees/forest'
import { treeBands } from '../trees/tree-bands'
import { countTreeTriangles } from './count-tree-triangles'
import { describeDevice } from './describe-device'
import { isLeafMesh } from './is-leaf-mesh'
import { PassTimer } from './pass-timer'
import { sendSpeedReport } from './send-speed-report'
import { showSpeedReport } from './show-speed-report'
import { controlName, type SpeedFrame, type SpeedView } from './speed-sample'
import { stepSets, usualState, type SpeedState, type SpeedStep } from './speed-steps'
import { writeSpeedReport } from './write-speed-report'

interface Tools {
  renderer: WebGPURenderer
  camera: PerspectiveCamera
  walker: Walker
  pipeline: ScaledPipeline
  adaptive: AdaptivePicture
  layers: SceneLayers
  lighting: Lighting
  environment: Environment
  trees: Object3D
  /** The material of the ground and its scans, for the steps of config.groundCost */
  ground: { material: Material; scans: Texture[] }
  forest: Pick<Forest, 'setLeavesLate'>
  hint: HTMLElement
  /** Maker and family of the graphics chip */
  chip: string
  level: string
  /** The steps of all parts, and whether a crash made them light */
  detail: string
}

/** What the visitor had before the test, to give it back */
interface Before { place: Place; scale: number; isAdaptive: boolean; mostWaiting: number; fineDistance: number; remoteDistance: number; isHintHidden: boolean; hint: string; occlusionSamples: number; occlusionEvery: number; skipsStill: boolean; leavesLate: boolean; farShares: number[]; sparesDepth: boolean; hasGlow: boolean; isFine: boolean; groundCost: typeof config.groundCost; corners: typeof config.corners; skipsUnchanged: boolean; readsMarks: boolean; skipsInstanceCopy: boolean }
/** What of the slow changes is in place right now */
interface Shown { leavesFirst: boolean | 'near'; sparesDepth: boolean; hasGlow: boolean; isFine: boolean }
interface Run { set: StepSet; steps: SpeedStep[]; shown: Shown; isPreparing: boolean; problems: string[]; views: SpeedView[]; plan: { view: number; step: string }[]; at: number; state: SpeedState; base: Place; hidden: Object3D[]; started: number; entered: number; since: number; settled: number; isMeasuring: boolean; isDrawing: boolean; frameAt: number; pictureAt: number; gap: number; before: Before; waiting: Promise<void>[]; lock: Promise<WakeLockSentinel | undefined> }

type StepSet = keyof typeof stepSets
/** Steps of the usual set whose passes are listed one by one */
const listedParts = ['sharp50', 'sharp25', 'nothing']
/** Views of the config that are measured unless the address names others, as in ?measure=3,1,4: the park, where trees cost most, and the avenue with its houses and asphalt */
const usualViews = [3, 1]
/** A step first runs this many frames and milliseconds unmeasured, more after a change of the drawn size, whose pictures are made anew */
const [settleFrames, resizeFrames, settleMs] = [3, 6, 250]
/** Then it is measured for at least this many frames and milliseconds, and never longer than mostMs */
const [leastFrames, leastMs, mostMs] = [6, 600, 2500]
/** Frames that a trial runs unmeasured: its materials or finishing steps may just have been made anew, and the picture collected over time starts again */
const trialFrames = 8
/** Pictures to wait after the ground was changed, in which it is compiled again */
const compileFrames = 3
/** Seconds that a page opened with ?measure runs before the test, so that loading has ended */
const startAfter = 6
/** Milliseconds to wait for the last times of the chip */
const patience = 4000

/** Measures on the device itself what a frame costs and which part of it: stands at fixed views, leaves out or changes one thing at a time, always between two untouched pictures, and reports a table. The page calls beginFrame, beginPicture and endFrame around the parts of every frame */
export class SpeedTest {
  private readonly tools: Tools
  private readonly timer: PassTimer
  private readonly queue: GPUQueue | undefined
  private readonly paused: Object3D[] = []
  private readonly aside = new Vector3()
  private run: Run | undefined = undefined
  private startsAt: { time: number; views: number[]; set: StepSet } | undefined = undefined

  constructor(tools: Tools) {
    this.tools = tools
    this.timer = new PassTimer(tools.renderer)
    const { backend } = tools.renderer
    if ('device' in backend && backend.device instanceof GPUDevice) this.queue = backend.device.queue
  }

  /** Takes what has changed while the page runs: other trees, another level or detail */
  follow(tools: Partial<Pick<Tools, 'forest' | 'trees' | 'level' | 'detail'>>) {
    Object.assign(this.tools, tools)
  }

  get isRunning() {
    return this.run !== undefined
  }

  /** Starts once the page has run for some seconds; wanted is the value of ?measure and steps that of &steps: parts, trials for the settings that are candidates, ground, main, leaves or corners */
  startSoon({ wanted, steps }: { wanted: string | null; steps: string | null }) {
    const views = (wanted ?? '').split(',').map(Number).filter((view) => Number.isInteger(view) && view >= 1 && view <= config.views.length)
    this.startsAt = { time: performance.now() + startAfter * 1000, views: views.length > 0 ? views : usualViews, set: isStepSet(steps) ? steps : 'parts' }
  }

  start({ views = usualViews, set = 'parts' }: { views?: number[]; set?: StepSet } = {}) {
    if (this.run) return
    const { walker, pipeline, adaptive, hint } = this.tools
    const now = performance.now()
    const before = { place: walker.place, scale: pipeline.chosenScale, isAdaptive: adaptive.isOn, mostWaiting: config.picture.mostWaiting, fineDistance: config.buildings.fineDistance, remoteDistance: config.buildings.remoteDistance, isHintHidden: hint.hidden === true, hint: hint.textContent ?? '', occlusionSamples: config.picture.occlusionSamples, occlusionEvery: config.picture.occlusionEvery, skipsStill: config.culling.skipsStill, leavesLate: config.treeCost.leavesLate, farShares: config.trees.farShares, sparesDepth: config.picture.sparesDepth, hasGlow: config.picture.hasGlow, isFine: config.upscaling.isFine, groundCost: { ...config.groundCost }, corners: { ...config.corners }, skipsUnchanged: config.page.skipsUnchanged, readsMarks: config.page.readsMarks, skipsInstanceCopy: config.page.skipsInstanceCopy }
    const steps = stepSets[set]
    const names = [controlName, ...steps.flatMap(({ name }) => [name, controlName])]
    const run: Run = { set, steps, shown: { leavesFirst: true, sparesDepth: before.sparesDepth, hasGlow: before.hasGlow, isFine: before.isFine }, isPreparing: false, problems: [], views: [], plan: views.flatMap((view) => names.map((step) => ({ view: view - 1, step }))), at: 0, state: usualState, base: before.place, hidden: [], started: now, entered: now, since: now, settled: 0, isMeasuring: false, isDrawing: false, frameAt: now, pictureAt: now, gap: 0, before, waiting: [], lock: keepScreenOn() }
    this.run = run
    adaptive.isOn = false
    hint.hidden = false
    this.timer.start()
    this.enter(run)
  }

  /** Call before anything of a frame */
  beginFrame() {
    if (this.startsAt && performance.now() > this.startsAt.time) {
      this.start(this.startsAt)
      this.startsAt = undefined
    }
    const { run } = this
    if (!run) return
    const now = performance.now()
    run.gap = now - run.frameAt
    run.frameAt = now
    run.isDrawing = true
    this.stand(run)
    if (run.state.redrawsShadows) this.tools.lighting.redrawShadows()
    this.timer.beginFrame()
  }

  /** Call when the page has done its own work and the picture is drawn next */
  beginPicture() {
    const { run } = this
    if (!run?.isDrawing) return
    run.pictureAt = performance.now()
    // only now, because many things decide in every frame by themselves whether they are visible
    for (const object of run.hidden) {
      if (!object.visible) continue
      object.visible = false
      this.paused.push(object)
    }
  }

  /** Call after the picture */
  endFrame() {
    const { run } = this
    if (!run?.isDrawing) return
    const end = performance.now()
    run.isDrawing = false
    for (const object of this.paused) object.visible = true
    this.paused.length = 0
    const { render } = this.tools.renderer.info
    const frame: SpeedFrame = { gap: run.gap, update: run.pictureAt - run.frameAt, draw: end - run.pictureAt, wait: undefined, chip: undefined, passes: [], draws: render.drawCalls, triangles: render.triangles }
    const times = this.timer.endFrame()
    const elapsed = end - run.since
    if (run.isPreparing) return
    if (!run.isMeasuring) {
      run.settled++
      if (run.settled < this.settleFrames(run) || elapsed < settleMs) return
      run.isMeasuring = true
      run.since = end
      return
    }
    run.waiting.push(this.fill({ frame, times, end }))
    const { samples } = run.views[run.views.length - 1]
    const { frames } = samples[samples.length - 1]
    frames.push(frame)
    if ((frames.length >= leastFrames && elapsed >= leastMs) || elapsed > mostMs) this.next(run)
  }

  /** The times that are only known later */
  private async fill({ frame, times, end }: { frame: SpeedFrame; times: ReturnType<PassTimer['endFrame']>; end: number }) {
    const done = this.queue?.onSubmittedWorkDone().then(() => { frame.wait = performance.now() - end })
    const { time, passes } = await times
    frame.chip = time
    frame.passes = passes
    await done
  }

  /** Longer after a change of the drawn size, whose pictures are made anew */
  private settleFrames({ set, plan, at, steps, state }: Run) {
    if (set !== 'parts') return trialFrames
    const last = plan[at - 1]
    return state.scale === (last ? findState({ steps, step: last.step }).scale : usualState.scale) ? settleFrames : resizeFrames
  }

  private next(run: Run) {
    const { plan, views } = run
    const view = views[views.length - 1]
    // of the first untouched picture of a view, before anything is hidden
    if (view.samples.length === 1) view.trees = countTreeTriangles(this.tools)
    const { treeDistances, farShares, hasFlatCards, hasCloseCards } = run.state
    if (treeDistances !== undefined || farShares !== undefined || !hasFlatCards || !hasCloseCards) view.samples[view.samples.length - 1].leaves = countTreeTriangles(this.tools).leaves
    run.at++
    if (run.at < plan.length) return this.enter(run)
    run.isPreparing = true
    void this.finish(run)
  }

  private async finish(run: Run) {
    await this.setUp({ run, state: usualState })
    this.restore(run)
    this.run = undefined
    await this.report(run)
  }

  /** Changes that take longer than a frame: other finishing steps and other materials of the leaves. Frames go on meanwhile and are not counted */
  private async setUp({ run: { shown, before, problems }, state }: { run: Run; state: SpeedState }) {
    const { pipeline, forest } = this.tools
    const picture = { sparesDepth: state.sparesDepth ?? before.sparesDepth, hasGlow: state.hasGlow ?? before.hasGlow }
    const isFine = state.isFine ?? before.isFine
    const corners = { ...before.corners, ...state.corners }
    if (picture.sparesDepth !== shown.sparesDepth || picture.hasGlow !== shown.hasGlow || isFine !== shown.isFine || JSON.stringify(corners) !== JSON.stringify(config.corners)) {
      Object.assign(config.corners, corners)
      Object.assign(config.picture, picture)
      config.upscaling.isFine = isFine
      Object.assign(shown, picture, { isFine })
      await pipeline.rebuild().catch((error: unknown) => problems.push(`finishing steps not made: ${String(error)}`))
    }
    pipeline.setOcclusionSamples(state.occlusionSamples ?? before.occlusionSamples)
    config.picture.occlusionEvery = state.occlusionEvery ?? before.occlusionEvery
    config.culling.skipsStill = state.skipsStill && before.skipsStill
    config.page.skipsUnchanged = state.skipsUnchanged ?? before.skipsUnchanged
    config.page.readsMarks = state.readsMarks ?? before.readsMarks
    config.page.skipsInstanceCopy = state.skipsInstanceCopy ?? before.skipsInstanceCopy
    const leavesFirst = state.leaves === 'farOnce' ? 'near' : state.leaves !== 'once'
    if (leavesFirst !== shown.leavesFirst) leafPasses.setFirst(leavesFirst)
    shown.leavesFirst = leavesFirst
    forest.setLeavesLate(state.leaves === 'late' || (state.leaves !== 'early' && before.leavesLate))
    config.trees.farShares = state.farShares ?? before.farShares
    Object.assign(treeBands, { forced: state.treeDistances, isFlat: state.hasFlatCards, isClose: state.hasCloseCards })
    leafPasses.setBackCut(state.leafBackCut ?? config.treeCost.leafBackCut)
    leafPasses.setBare(state.leafDepthBare ?? config.treeCost.leafDepthBare)
    leafPasses.setReads({ reads: state.leafAnisotropy ?? config.treeCost.leafAnisotropy, blends: state.leafMipBlend ?? config.treeCost.leafMipBlend })
    leafPasses.blur.value = state.leafBlur
    await this.setGround({ ...before.groundCost, ...state.ground })
    // also sets the mipmap level that fits the drawn size
    pipeline.setScale(state.scale)
    mipBias.value += state.blur
  }

  /** Compiles the ground again for other steps of config.groundCost, and hands its scans to the chip again if they are to be read with another anisotropy */
  private async setGround(wanted: typeof config.groundCost) {
    if (JSON.stringify(wanted) === JSON.stringify(config.groundCost)) return
    const { material, scans } = this.tools.ground
    Object.assign(config.groundCost, wanted)
    for (const scan of scans) {
      if (scan.anisotropy === wanted.anisotropy) continue
      scan.anisotropy = wanted.anisotropy
      scan.needsUpdate = true
    }
    material.needsUpdate = true
    // the next picture compiles and loads, which must not fall into the measured frames
    for (let frame = 0; frame < compileFrames; frame++) await new Promise(requestAnimationFrame)
  }

  /** Sets up the step that is measured next */
  private enter(run: Run) {
    const { walker, adaptive, layers, trees, camera, hint } = this.tools
    const { plan, at, views, before, steps } = run
    const { view, step } = plan[at]
    if (at === 0 || plan[at - 1].view !== view) {
      walker.goToView(view)
      run.base = walker.place
      views.push({ name: config.views[view].name, x: camera.position.x, z: camera.position.z, trees: { all: 0, leaves: 0 }, samples: [] })
    }
    const state = findState({ steps, step })
    run.state = state
    views[views.length - 1].samples.push({ step, frames: [] })
    adaptive.isTimed = state.isTimed
    this.timer.isPaused = !state.isTimed
    config.picture.mostWaiting = state.isQueued ? before.mostWaiting : 0
    Object.assign(config.buildings, state.hasCoarseHouses ? { fineDistance: 0, remoteDistance: 0 } : { fineDistance: before.fineDistance, remoteDistance: before.remoteDistance })
    run.hidden = layers.list.filter(({ name }) => state.hidden.includes(name)).flatMap(({ objects }) => objects)
    if (state.hidesLeaves) trees.traverse((object) => { if (object instanceof Mesh && isLeafMesh(object)) run.hidden.push(object) })
    if (state.leaves === 'depthOnly') trees.traverse((object) => { if (object instanceof Mesh && isLitLeafMesh(object)) run.hidden.push(object) })
    run.isPreparing = true
    run.isMeasuring = false
    void this.setUp({ run, state }).then(() => {
      const now = performance.now()
      Object.assign(run, { entered: now, since: now, settled: 0, isPreparing: false })
    })
    const left = ((performance.now() - run.started) / Math.max(at, 1)) * (plan.length - at)
    hint.textContent = `Measuring speed, ${at + 1} of ${plan.length}${at > 2 ? `, about ${Math.ceil(left / 5000) * 5} s left` : ''}. Please do not touch.`
  }

  /** Puts the walker where the step wants him, whatever the visitor does */
  private stand({ base, state: { walk, turn, pitch }, entered }: Run) {
    const { walker, camera } = this.tools
    const seconds = walk + turn > 0 ? (performance.now() - entered) / 1000 : 0
    const [basePitch, yaw] = base.look
    this.aside.set(1, 0, 0).applyQuaternion(camera.quaternion).setY(0).normalize().multiplyScalar(walk * seconds)
    const [x, y, z] = base.position
    walker.goToPlace({ ...base, position: [x + this.aside.x, y, z + this.aside.z], look: [pitch ?? basePitch, yaw + turn * seconds] })
  }

  private restore({ before, lock }: Run) {
    const { walker, pipeline, adaptive, hint } = this.tools
    this.timer.stop()
    pipeline.setScale(before.scale)
    adaptive.isOn = before.isAdaptive
    adaptive.isTimed = true
    this.timer.isPaused = false
    config.picture.mostWaiting = before.mostWaiting
    Object.assign(config.buildings, { fineDistance: before.fineDistance, remoteDistance: before.remoteDistance })
    walker.goToPlace(before.place)
    hint.textContent = 'Speed measured, writing the table …'
    void lock.then((sentinel) => sentinel?.release())
  }

  private async report({ views, waiting, started, before, set, steps, problems }: Run) {
    const { renderer, environment: { settings: { month, day, hour, weather } }, chip, level, detail, hint } = this.tools
    const seconds = (performance.now() - started) / 1000
    await Promise.race([Promise.all(waiting), new Promise((resolve) => setTimeout(resolve, patience))])
    const facts = [...describeDevice({ renderer, chip }), ...problems, detail, `steps ${set} · settings of the address ${new URLSearchParams(location.search).get('set') ?? 'none'} · level ${level} · sharpness before ${Math.round(before.scale * 100)} % · day ${day}.${month}. ${hour.toFixed(1)} h, ${weather} · queue of ${before.mostWaiting} · ground ${JSON.stringify(before.groundCost)}`]
    const lines = writeSpeedReport({ facts, views, seconds, listed: set === 'parts' ? listedParts : steps.map(({ name }) => name) })
    hint.textContent = before.hint
    hint.hidden = before.isHintHidden
    const tell = showSpeedReport(lines)
    tell(await sendSpeedReport(lines))
    document.body.dataset.speedTest = 'done'
  }
}

function isStepSet(name: string | null): name is StepSet {
  return name !== null && name in stepSets
}

function findState({ steps, step }: { steps: SpeedStep[]; step: string }): SpeedState {
  return { ...usualState, ...steps.find(({ name }) => name === step)?.change }
}

/** The pass that lights leaves where their depth pass found them */
function isLitLeafMesh(mesh: Mesh) {
  const materials: Material[] = [mesh.material].flat()
  return materials.some(({ depthFunc }) => depthFunc === EqualDepth)
}

/** Phones dim and stop a page that nobody touches for a minute */
async function keepScreenOn() {
  if (!('wakeLock' in navigator)) return undefined
  return navigator.wakeLock.request('screen').catch(() => undefined)
}
