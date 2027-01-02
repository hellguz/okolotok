/** Walk through the built app with real key presses and check the movement; run: node scripts/check-walking.mjs [build] [--group bridge] */
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { App } from './app.mjs'

/** From the road under the bridge up to the pavement of the avenue */
const stairs = {
  west: [[-124.4, 259.6], [-125.2, 257.8], [-133.2, 240.2], [-129, 238.1]],
}
/** Each group needs only a freshly started app, so groups can run side by side */
const groups = {
  controls: [checkLook, checkDirections, checkPace, checkEyeHeight, checkViews, checkFlight],
  bridge: [checkBridge, checkLimits, checkReach],
  obstacles: [() => checkObstacles(1 / 60)],
  slowObstacles: [() => checkObstacles(0.1)],
  cars: [checkCars],
}
const { values: { group }, positionals: [build] } = parseArgs({ allowPositionals: true, options: { group: { type: 'string' } } })
const app = new App({ build })
let failures = 0
if (group) await runGroup(group)
else await runAll()

/** The controls depend on real frames, so they run alone; the rest is calculation */
async function runAll() {
  const [first, ...others] = Object.keys(groups)
  const codes = [await startGroup(first), ...await Promise.all(others.map(startGroup))]
  const failed = Object.keys(groups).filter((_, i) => codes[i] !== 0)
  console.log(failed.length ? `Failed groups: ${failed.join(', ')}` : 'All checks passed')
  process.exitCode = failed.length ? 1 : 0
}

function startGroup(name) {
  return new Promise((resolve) => {
    spawn(process.execPath, [fileURLToPath(import.meta.url), ...(build ? [build] : []), '--group', name], { stdio: 'inherit' }).once('close', resolve)
  })
}

async function runGroup(name) {
  if (!groups[name]) throw new Error(`Unknown group ${name}, use one of ${Object.keys(groups).join(', ')}`)
  const started = performance.now()
  try {
    await app.open()
    await app.showView(1)
    const ready = performance.now()
    for (const check of groups[name]) await check()
    console.log(`${name}: started in ${Math.round((ready - started) / 1000)} s, checked in ${Math.round((performance.now() - ready) / 1000)} s, ${failures} failed`)
  } finally {
    if (app.problems.size) console.log([...app.problems].join('\n---\n'))
    await app.close()
  }
  process.exitCode = failures ? 1 : 0
}

async function checkLook() {
  await app.page.mouse.move(800, 450)
  const idle = await state()
  await app.page.mouse.move(700, 450)
  const before = await state()
  report('the mouse alone does not turn', Math.abs(turn(idle.forward, before.forward)) < 0.001, turn(idle.forward, before.forward))
  await app.page.mouse.move(800, 450)
  await app.page.mouse.down()
  await app.page.mouse.move(900, 450)
  const right = await state()
  report('dragging to the right turns right', turn(before.forward, right.forward) > 0.1, turn(before.forward, right.forward))
  await app.page.mouse.move(900, 350)
  const up = await state()
  report('dragging up looks up', up.forward[1] > right.forward[1] + 0.1, up.forward[1])
  await app.page.mouse.up()
  await app.page.mouse.move(700, 450)
  const after = await state()
  report('letting go stops turning', Math.abs(turn(up.forward, after.forward)) < 0.001 && await app.page.evaluate(() => !document.pointerLockElement), turn(up.forward, after.forward))
}

async function checkDirections() {
  // open paving, so nothing is in the way
  for (const [key, side, ahead] of [['KeyW', 0, 1], ['KeyS', 0, -1], ['KeyA', -1, 0], ['KeyD', 1, 0]]) {
    await start({ spot: [5, 232], towards: [-43, 157] })
    const from = await state()
    await hold([key], 1000)
    const to = await state()
    const [dx, dz] = [to.position[0] - from.position[0], to.position[2] - from.position[2]]
    const length = Math.hypot(dx, dz)
    const [fx, , fz] = from.forward
    const flat = Math.hypot(fx, fz)
    const along = (dx * fx + dz * fz) / flat / length
    const across = (dz * fx - dx * fz) / flat / length
    report(`${key} moves the right way`, length > 1 && Math.abs(along - ahead) < 0.05 && Math.abs(across - side) < 0.05, `${length.toFixed(2)} m, ahead ${along.toFixed(2)}, right ${across.toFixed(2)}`)
  }
}

async function checkPace() {
  for (const [name, keys, pace] of [['walk', ['KeyW'], 2.2], ['Shift run', ['ShiftLeft', 'KeyW'], 7]]) {
    await start({ spot: [5, 232], towards: [-43, 157] })
    const measured = await app.page.evaluate(measurePace, keys)
    report(`${name} speed`, Math.abs(measured - pace) < pace * 0.1, `${measured.toFixed(2)} m/s`)
  }
}

async function checkEyeHeight() {
  const worst = await app.page.evaluate(() => {
    const { walker, camera, heightAt } = window.inspect
    let worst = 0
    // walk by hand through many places, stepping the walker without waiting for frames
    for (let i = 0; i < 40; i++) {
      walker.goToView(i % 5)
      walker.look.y += i
      walker.keys.add('KeyW').add('ShiftLeft')
      for (let step = 0; step < 300; step++) {
        walker.update(1 / 60)
        const { x, y, z } = camera.position
        // on the bridge, or on the ground that may lie under it
        worst = Math.max(worst, Math.min(...[false, true].map((isBelow) => Math.abs(y - heightAt({ x, z, isBelow }) - 1.7))))
      }
      walker.keys.clear()
    }
    return worst
  })
  report('eye height stays 1.7 m on 40 runs', worst < 0.1, `largest difference ${worst.toFixed(3)} m`)
}

async function checkViews() {
  for (const key of ['1', '2', '3', '4', '5', '6']) {
    await app.page.keyboard.press(key)
    await app.page.waitForTimeout(200)
    const { position, isInSolid, isFlying } = await state()
    report(`key ${key} goes to a free spot`, !isInSolid && isFlying === (key === '6'), `x ${position[0].toFixed(0)} z ${position[2].toFixed(0)}`)
  }
}

/** Along the avenue over the bridge, along the road under it, up the stairs, and against its railings and abutments */
async function checkBridge() {
  const over = await follow([[-117.7, 207], [-98.5, 249], [-86.5, 275]])
  report('the avenue leads up onto the bridge', over.missed < 1 && over.end > 10.5 && over.jump < 0.12, describe(over))
  const back = await follow([[-86.5, 275], [-98.5, 249], [-117.7, 207], [-143.3, 150]])
  report('and down again', back.missed < 1 && back.end < over.end - 2 && back.jump < 0.12, describe(back))
  for (const [name, path] of [['east to west', [[-60, 270.5], [-90, 267.5], [-120, 264], [-152, 259.5]]], ['west to east', [[-152, 259.5], [-120, 264], [-90, 267.5], [-60, 270.5]]]]) {
    const under = await follow(path)
    report(`the road leads under the bridge, ${name}`, under.missed < 1 && under.highest < 8 && under.jump < 0.12, describe(under))
  }
  for (const [name, path] of Object.entries(stairs)) {
    const up = await follow(path)
    const down = await follow([...path].reverse())
    report(`the ${name} stairs lead up and down`, up.missed < 1 && down.missed < 1 && up.end - down.end > 3 && Math.max(up.jump, down.jump) < 0.3, `${describe(up)}; back ${describe(down)}`)
  }
  const edges = await app.page.evaluate(runAtBridge)
  report('railings hold walkers on the bridge', edges.fallen === 0, `${edges.fallen} of ${edges.above} fell`)
  report('nobody climbs the abutments from the road', edges.climbed === 0, `${edges.climbed} of ${edges.below} climbed`)
}

function describe({ missed, highest, end, jump }) {
  return `ends ${missed.toFixed(1)} m from the goal at ${end.toFixed(1)} m, highest ${highest.toFixed(1)} m, largest step ${jump.toFixed(2)} m`
}

function follow(path) {
  return app.page.evaluate(walkPath, path)
}

/** Runs in the page: walk from point to point without waiting for frames; heights are those of the feet */
function walkPath(path) {
  const { walker, camera } = window.inspect
  const [[x, z]] = path
  walker.goToView(0)
  // the road under the bridge starts and ends in the open, so the highest floor is the right one
  camera.position.set(x, walker.floor(x, z, Infinity), z)
  walker.speed = [0, 0]
  const result = { missed: 0, highest: -Infinity, end: 0, jump: 0 }
  walker.keys.add('KeyW')
  for (const [tx, tz] of path.slice(1)) {
    const left = () => Math.hypot(tx - camera.position.x, tz - camera.position.z)
    for (let step = 0; step < 3000 && left() > 0.4; step++) {
      const before = camera.position.y
      walker.look.set(0, Math.atan2(camera.position.x - tx, camera.position.z - tz), 0)
      walker.update(1 / 60)
      result.highest = Math.max(result.highest, camera.position.y - 1.7)
      result.jump = Math.max(result.jump, Math.abs(camera.position.y - before))
    }
    result.missed = Math.max(result.missed, left())
  }
  walker.keys.clear()
  result.end = camera.position.y - 1.7
  return result
}

/** Runs in the page: run in all directions from places on the bridge and on the road below */
function runAtBridge() {
  const { walker, camera, heightAt } = window.inspect
  const result = { above: 0, fallen: 0, below: 0, climbed: 0 }
  const run = ({ x, z, isBelow, yaw }) => {
    camera.position.set(x, heightAt({ x, z, isBelow }) + 1.7, z)
    walker.speed = [0, 0]
    walker.look.set(0, yaw, 0)
    walker.keys.add('KeyW').add('ShiftLeft')
    let largest = 0
    for (let step = 0; step < 100; step++) {
      const before = camera.position.y
      walker.update(1 / 30)
      largest = Math.max(largest, Math.abs(camera.position.y - before))
    }
    walker.keys.clear()
    // a fall or a climb is a sudden change of height, a slope is not
    return largest > 0.5
  }
  walker.goToView(0)
  for (let i = 0; i < 16; i++) {
    const yaw = (i / 16) * Math.PI * 2
    for (const [x, z] of [[-86, 262], [-90, 268], [-114, 262], [-108, 268], [-96, 256]]) {
      result.above++
      result.fallen += Number(run({ x, z, isBelow: false, yaw }))
    }
    for (const [x, z] of [[-85, 268], [-95, 266.5], [-105, 266], [-120, 264]]) {
      result.below++
      result.climbed += Number(run({ x, z, isBelow: true, yaw }))
    }
  }
  walker.goToView(0)
  return result
}

/** Run at every building corner, wall and many trunks from all sides, at normal and at very low frame rate */
async function checkObstacles(delta) {
  const result = await app.page.evaluate(runAtObstacles, delta)
  report(`walls and trunks block at ${Math.round(1 / delta)} fps`, result.runs > 1000 && result.entered === 0 && result.throughTrunk === 0, JSON.stringify(result))
  report(`no getting stuck at ${Math.round(1 / delta)} fps`, result.stuck === 0, `${result.stuck} of ${result.runs}`)
}

/** Walk into every parked car from the front, back and both sides, and into the gaps between a car and its neighbours */
async function checkCars() {
  const { runs, entered, passed, stuck, sealed } = await app.page.evaluate(walkIntoCars)
  report('parked cars block from every side', runs > 1000 && entered === 0 && passed === 0, `${runs} runs, ${entered} inside, ${passed} straight through`)
  report('no getting stuck between cars, or a car and a wall', stuck === 0, `${stuck} of ${runs}, ${sealed} starts skipped in gaps nobody can walk into`)
}

/** Fences, walls and cars must leave gates and passages open */
async function checkReach() {
  const { share, views, pockets } = await app.page.evaluate(floodFill)
  report('every ground viewpoint can be reached on foot', views.every(Boolean), views.join(' '))
  report('nearly all free ground can be reached on foot', share > 0.95, `${(share * 100).toFixed(1)} %, larger closed pockets: ${pockets.join('; ') || 'none'}`)
}

async function checkLimits() {
  const result = await app.page.evaluate(() => {
    const { walker, camera, area } = window.inspect
    let [x, z] = [0, 0]
    for (let i = 0; i < 64; i++) {
      walker.goToView(i % 5)
      walker.look.y = (i / 64) * Math.PI * 2
      walker.keys.add('KeyW').add('ShiftLeft')
      for (let step = 0; step < 1500; step++) {
        walker.update(0.05)
        x = Math.max(x, Math.abs(camera.position.x))
        z = Math.max(z, Math.abs(camera.position.z))
      }
      walker.keys.clear()
    }
    return { x, z, walk: area.walk }
  })
  report('area limits hold', result.x <= result.walk.x && result.z <= result.walk.z && (result.x > result.walk.x - 1 || result.z > result.walk.z - 1), JSON.stringify(result))
}

async function checkFlight() {
  await start({ spot: [5, 232], towards: [-43, 157] })
  const ground = await state()
  await app.page.keyboard.press('f')
  await app.page.mouse.move(800, 450)
  await app.page.mouse.down()
  await app.page.mouse.move(800, 200)
  await app.page.mouse.up()
  await hold(['KeyW'], 700)
  const up = await state()
  report('F flies up along the view', up.isFlying && up.position[1] > ground.position[1] + 2, `${(up.position[1] - ground.position[1]).toFixed(1)} m up`)
  await app.page.keyboard.press('f')
  await app.page.waitForTimeout(1500)
  const down = await state()
  report('F again lands', !down.isFlying && down.position[1] < 20, `y ${down.position[1].toFixed(1)}`)
  const inside = await app.page.evaluate(() => {
    const { walker, camera, area } = window.inspect
    return area.buildings.filter(({ rings }) => {
      const points = rings[0].points
      walker.isFlying = true
      camera.position.set(points.reduce((sum, p) => sum + p[0], 0) / points.length, 60, points.reduce((sum, p) => sum + p[1], 0) / points.length)
      walker.toggleFlight()
      return walker.isInSolid([camera.position.x, camera.position.z])
    }).length
  })
  report('landing on a roof ends outside, for every building', inside === 0, `${inside} inside`)
  await app.page.keyboard.press('Escape')
}

/** Runs in the page */
function runAtObstacles(delta) {
  const { walker, camera, area } = window.inspect
  const trunks = area.trees.filter(([name]) => name !== 'shrub')
  const targets = [...area.buildings.flatMap(({ rings }) => rings.flatMap(({ points }) => points)), ...trunks.filter((_, i) => i % 12 === 0).map(([, x, z]) => [x, z])]
  const result = { runs: 0, entered: 0, throughTrunk: 0, stuck: 0 }
  walker.goToView(0)
  for (const [x, z] of targets) {
    if (Math.abs(x) > area.walk.x - 8 || Math.abs(z) > area.walk.z - 8) continue
    // a run starts 5 m away and is shorter than 12 m
    const near = trunks.filter(([, tx, tz]) => Math.hypot(tx - x, tz - z) < 25)
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + 0.2
      const spot = walker.pushOut([x + Math.sin(angle) * 5, z + Math.cos(angle) * 5])
      if (!spot || walker.isInSolid(spot)) continue
      result.runs++
      camera.position.set(spot[0], walker.floor(spot[0], spot[1], Infinity), spot[1])
      walker.speed = [0, 0]
      walker.look.set(0, angle, 0)
      walker.keys.add('KeyW').add('ShiftLeft')
      let isIn = false
      let isThrough = false
      for (let time = 0; time < 1.6; time += delta) {
        walker.update(delta)
        const { x: px, z: pz } = camera.position
        isIn ||= walker.isInSolid([px, pz])
        isThrough ||= near.some(([, tx, tz]) => Math.abs(tx - px) < 0.4 && Math.hypot(tx - px, tz - pz) < 0.4)
      }
      // turning round must always lead away again
      const before = camera.position.clone()
      walker.keys.clear()
      let best = 0
      for (let turn = 0; turn < 8 && best < 0.5; turn++) {
        camera.position.copy(before)
        walker.look.y = angle + Math.PI + (turn * Math.PI) / 4
        walker.keys.add('KeyW')
        for (let time = 0; time < 1; time += delta) walker.update(delta)
        walker.keys.clear()
        best = Math.max(best, Math.hypot(camera.position.x - before.x, camera.position.z - before.z))
      }
      result.entered += Number(isIn)
      result.throughTrunk += Number(isThrough)
      result.stuck += Number(best < 0.5)
    }
  }
  walker.goToView(0)
  return result
}

/** Runs in the page; the walker knows the outlines of the cars after those of the buildings */
function walkIntoCars() {
  const { walker, camera, area, cars } = window.inspect
  const delta = 1 / 60
  const result = { runs: 0, entered: 0, passed: 0, stuck: 0, sealed: 0 }
  const walk = (yaw, seconds) => {
    walker.speed = [0, 0]
    walker.look.set(0, yaw, 0)
    walker.keys.add('KeyW')
    let isInside = false
    for (let time = 0; time < seconds; time += delta) {
      walker.update(delta)
      isInside ||= walker.isInSolid([camera.position.x, camera.position.z])
    }
    walker.keys.clear()
    return isInside
  }
  const canLeave = (from) => [0, 1, 2, 3, 4, 5, 6, 7].some((turn) => {
    camera.position.copy(from)
    walk((turn * Math.PI) / 4, 1)
    return Math.hypot(camera.position.x - from.x, camera.position.z - from.z) > 0.5
  })
  walker.goToView(0)
  for (const [corners] of walker.solids.slice(area.buildings.length, area.buildings.length + cars.footprints.length)) {
    const [x, z] = [0, 1].map((axis) => corners.reduce((sum, corner) => sum + corner[axis], 0) / corners.length)
    if (Math.abs(x) > area.walk.x - 5 || Math.abs(z) > area.walk.z - 5) continue
    corners.forEach((corner, i) => {
      const next = corners[(i + 1) % corners.length]
      // straight at the middle of a side, then along the side close to the car, which leads into gaps
      const middle = [(corner[0] + next[0]) / 2, (corner[1] + next[1]) / 2]
      const away = Math.hypot(middle[0] - x, middle[1] - z)
      const [ox, oz] = [(middle[0] - x) / away, (middle[1] - z) / away]
      const along = Math.atan2(corner[0] - next[0], corner[1] - next[1])
      for (const [spot, yaw, isStraight] of [[[middle[0] + ox * 1.5, middle[1] + oz * 1.5], Math.atan2(ox, oz), true], [[corner[0] + ox * 0.55, corner[1] + oz * 0.55], along, false]]) {
        const free = walker.pushOut(spot)
        if (!free || walker.isInSolid(free) || Math.hypot(free[0] - spot[0], free[1] - spot[1]) > 0.6) continue
        camera.position.set(free[0], walker.floor(free[0], free[1], Infinity), free[1])
        if (!canLeave(camera.position.clone())) {
          // a gap closed on all sides, where only this check can put the walker
          result.sealed++
          continue
        }
        camera.position.set(free[0], walker.floor(free[0], free[1], Infinity), free[1])
        result.runs++
        result.entered += Number(walk(yaw, 2.5))
        const end = camera.position.clone()
        // ending on the far side after walking straight at it would mean the car let us through
        result.passed += Number(isStraight && (end.x - x) * ox + (end.z - z) * oz < -away)
        result.stuck += Number(!canLeave(end))
      }
    })
  }
  walker.goToView(0)
  return result
}

/** Runs in the page: spread over a half-metre grid from the first viewpoint, the way a walker could; on the bridge rather than under it */
function floodFill() {
  const { walker, camera, area, heightAt } = window.inspect
  const step = 0.5
  const columns = Math.floor((area.walk.x * 2) / step)
  const rows = Math.floor((area.walk.z * 2) / step)
  const spotOf = (i) => [((i % columns) + 0.5) * step - area.walk.x, (Math.floor(i / columns) + 0.5) * step - area.walk.z]
  const indexOf = (x, z) => Math.floor((z + area.walk.z) / step) * columns + Math.floor((x + area.walk.x) / step)
  // 0 blocked, 1 free, above that the number of the region
  const region = Uint32Array.from({ length: columns * rows }, (_, i) => {
    const spot = spotOf(i)
    const near = walker.pushOut(spot)
    return Number(near !== null && Math.hypot(near[0] - spot[0], near[1] - spot[1]) < step / 2 && !walker.isInSolid(near))
  })
  const floors = Float32Array.from(region, (_, i) => { const [x, z] = spotOf(i); return heightAt({ x, z }) })
  const free = region.reduce((sum, value) => sum + value, 0)
  const regions = []
  const fill = (from) => {
    const queue = [from]
    const id = regions.length + 2
    region[from] = id
    for (let at = 0; at < queue.length; at++) {
      const i = queue[at]
      const column = i % columns
      for (const next of [column > 0 ? i - 1 : -1, column < columns - 1 ? i + 1 : -1, i - columns, i + columns]) {
        if (region[next] !== 1 || Math.abs(floors[next] - floors[i]) > 0.6) continue
        region[next] = id
        queue.push(next)
      }
    }
    regions.push({ size: queue.length, spot: spotOf(from) })
  }
  const starts = [0, 1, 2, 3, 4].map((view) => {
    walker.goToView(view)
    return indexOf(camera.position.x, camera.position.z)
  })
  fill(starts[0])
  region.forEach((value, i) => value === 1 && fill(i))
  const pockets = regions.slice(1).filter(({ size }) => size > 200).map(({ size, spot }) => `${Math.round(size * step * step)} m2 near ${spot.map(Math.round)}`)
  return { share: regions[0].size / free, views: starts.map((i) => region[i] === 2), pockets }
}

/** Runs in the page: average speed over real frames in the walker's own time, which leaves out hiccups of a busy machine */
async function measurePace(keys) {
  const { camera, walker } = window.inspect
  const update = walker.update.bind(walker)
  let time = 0
  walker.update = (delta) => {
    time += delta
    update(delta)
  }
  for (const code of keys) window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code }))
  await new Promise((resolve) => setTimeout(resolve, 700))
  const [from, since] = [camera.position.clone(), time]
  await new Promise((resolve) => setTimeout(resolve, 1500))
  const pace = Math.hypot(camera.position.x - from.x, camera.position.z - from.z) / (time - since)
  for (const code of keys) window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code }))
  delete walker.update
  return pace
}

/** Hold keys for milliseconds of the app's own time, which runs slower than the clock when frames are few */
async function hold(keys, time) {
  for (const key of keys) await app.page.keyboard.down(key)
  await app.page.evaluate(waitForSteps, time / 1000)
  for (const key of keys) await app.page.keyboard.up(key)
}

function start({ spot, towards }) {
  return app.page.evaluate(({ spot: [x, z], towards: [tx, tz] }) => {
    const { walker, camera } = window.inspect
    walker.isFlying = false
    walker.speed = [0, 0]
    camera.position.set(x, walker.floor(x, z), z)
    walker.look.set(0, Math.atan2(x - tx, z - tz), 0)
    camera.quaternion.setFromEuler(walker.look)
  }, { spot, towards })
}

function state() {
  return app.page.evaluate(() => {
    const { walker, camera } = window.inspect
    const { x, y, z } = camera.position
    const e = camera.matrixWorld.elements
    camera.updateMatrixWorld()
    return { position: [x, y, z], forward: [-e[8], -e[9], -e[10]], isFlying: walker.isFlying, isInSolid: walker.isInSolid([x, z]) }
  })
}

/** Runs in the page until the walker has been moved for this many seconds */
function waitForSteps(seconds) {
  const { walker } = window.inspect
  const update = walker.update.bind(walker)
  return new Promise((resolve) => {
    let time = 0
    walker.update = (delta) => {
      update(delta)
      time += delta
      if (time < seconds) return
      delete walker.update
      resolve()
    }
  })
}

/** Signed angle seen from above, positive to the right */
function turn([ax, , az], [bx, , bz]) {
  return Math.atan2(ax * bz - az * bx, ax * bx + az * bz)
}

function report(name, isGood, detail = '') {
  if (!isGood) failures++
  console.log(`${isGood ? 'ok  ' : 'FAIL'} ${name}${detail === '' ? '' : ` (${detail})`}`)
}
