/** Pictures of the driving cars: node scripts/take-traffic-pictures.mjs <build folder from the project> <folder for the pictures> [names] */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { weatherScenes } from '../src/weather/weather-scenes.ts'
import { App } from './app.mjs'

/** Beside the avenue, looking along it against the traffic of its other half */
const place = { position: [-187, 3.2, 24], look: [-0.08, Math.atan2(0.62, 0.78)], isFlying: true }
const shots = {
  avenue: { scene: 'summer-noon', place },
  tram: { scene: 'after-rain', follow: { kind: 'street', box: [-85, -25, -145, -95] } },
  yard: { scene: 'golden-autumn', follow: { kind: 'yard', isSlow: true } },
  night: { scene: 'rainy-night', place },
  nightclose: { scene: 'night-snowfall', follow: { kind: 'street' } },
  snow: { scene: 'deep-snow', follow: { kind: 'street' } },
  snowavenue: { scene: 'deep-snow', place },
  close: { scene: 'summer-noon', follow: { kind: 'street', from: [4.6, -3.1] } },
  nightwet: { scene: 'rainy-night', follow: { kind: 'street', from: [7.5, -3.2] } },
  nightbrake: { scene: 'rainy-night', follow: { kind: 'street', from: [-6.5, -3], isBraking: true } },
  snowclose: { scene: 'deep-snow', follow: { kind: 'street', from: [6, -3.3] } },
  spray: { scene: 'rainy-night', hour: 15, follow: { kind: 'avenue', isBehind: true } },
  turn: { scene: 'golden-autumn', follow: { kind: 'any', isTurning: true }, frames: 6 },
}
const [build, folder, chosen] = process.argv.slice(2)
const names = chosen ? chosen.split(',') : Object.keys(shots)
mkdirSync(folder, { recursive: true })
const app = new App({ build })
app.query = '&weather=clear'
try {
  await app.open()
  const { page } = app
  await app.showView(1)
  for (const name of names) {
    const { scene, place, follow, hour, frames = 1 } = shots[name]
    await page.evaluate(({ scene, place }) => {
      const { walker, weather, traffic } = window.inspect
      traffic.isRunning = true
      if (place) walker.goToPlace({ ...place, position: [place.position[0], window.inspect.heightAt({ x: place.position[0], z: place.position[2] }) + place.position[1], place.position[2]] })
      weather.showScene(scene)
    }, { scene: { ...weatherScenes[scene], ...(hour && { hour }) }, place })
    await wait({ page, seconds: 1 })
    await page.waitForFunction(() => window.inspect.forest.isSettled, undefined, { timeout: 120000 })
    await page.evaluate(() => window.inspect.weather.settle())
    await wait({ page, seconds: 2 })
    if (follow) console.log(name, await page.evaluate(findCar, follow))
    await wait({ page, seconds: follow ? 1 : 5 })
    if (!follow) await page.screenshot({ path: join(folder, `${name}-moving.jpg`), type: 'jpeg', quality: 90 })
    await page.evaluate(() => { window.inspect.traffic.isRunning = false })
    for (let i = 0; i < frames; i++) {
      if (i > 0) await page.evaluate(() => {
        const { traffic, drawFrame } = window.inspect
        traffic.isRunning = true
        for (let k = 0; k < 12; k++) drawFrame(1 / 30)
        traffic.isRunning = false
      })
      await wait({ page, seconds: 1 })
      await page.screenshot({ path: join(folder, `${name}${frames > 1 ? i : ''}.jpg`), type: 'jpeg', quality: 90 })
    }
    console.log(name, await page.evaluate(() => {
      const { traffic: { traffic: cars, group } } = window.inspect
      return `cars ${cars.route.filter((r) => r >= 0).length} seen ${cars.seen.filter((s) => s).length} meshes ${group.children.filter((m) => m.visible).length} triangles ${group.children.reduce((sum, m) => sum + (m.visible ? m.geometry.instanceCount * m.geometry.index.count / 3 : 0), 0)}`
    }))
  }
  console.log('update ms', await page.evaluate(measure))
} finally {
  if (app.problems.size) console.log([...app.problems].slice(0, 12).join('\n---\n'))
  await app.close()
}

async function wait({ page, seconds }) {
  const until = await page.evaluate((seconds) => Number(document.body.dataset.seconds) + seconds, seconds)
  await page.waitForFunction((until) => Number(document.body.dataset.seconds) >= until, until, { timeout: 120000 })
}

/** Runs the traffic ahead until a car fits, then stands beside its way */
async function findCar({ kind, isTurning = false, isBehind = false, isBraking = false, isSlow = false, from: place, box = [-260, 260, -230, 230] }) {
  const { traffic: { traffic: cars }, walker, heightAt, drawFrame } = window.inspect
  const { cars: parked } = await (await fetch('data/parked-cars.json')).json()
  const { routes } = cars.net
  for (let step = 0; step < 40000; step++) {
    cars.update(1 / 30)
    if (step % 5) continue
    for (let car = 0; car < cars.capacity; car++) {
      const route = routes[cars.route[car]]
      if (!route || (kind !== 'any' && route.kind !== kind) || cars.x[car] < box[0] || cars.x[car] > box[1] || cars.z[car] < box[2] || cars.z[car] > box[3] || cars.speed[car] < (kind === 'avenue' ? 9 : 2.2) || (isBraking && cars.thrust[car] > -1) || (isSlow && route.limit[cars.cell[car]] > 4.6)) continue
      const { bend, at } = route
      const from = cars.cell[car]
      let turned = 0
      for (let i = from; i < bend.length - 1 && at[i] < at[from] + 13; i++) turned += bend[i] * (at[i + 1] - at[i])
      if (isTurning ? Math.abs(turned) < 1.2 || Math.abs(bend[from]) > 0.05 : Math.abs(turned) > 0.4) continue
      const angle = cars.heading[car]
      const inner = Math.sign(turned)
      const [ahead, side] = place ?? (isBehind ? [-9, 3.4] : isTurning ? [15, -3 * inner] : [8.5, -4])
      for (const sign of isTurning ? [1] : [1, -1]) {
        const x = cars.x[car] + Math.cos(angle) * ahead - Math.sin(angle) * side * sign
        const z = cars.z[car] + Math.sin(angle) * ahead + Math.cos(angle) * side * sign
        if (parked.some(([px, pz]) => Math.hypot(px - x, pz - z) < 3.4)) continue
        const y = heightAt({ x, z }) + (isTurning ? 2.4 : 1.7)
        const [goal, aside] = isTurning ? [5, 2 * inner] : [isBehind ? 5 : 0, 0]
        const dx = cars.x[car] + Math.cos(angle) * goal - Math.sin(angle) * aside - x
        const dz = cars.z[car] + Math.sin(angle) * goal + Math.cos(angle) * aside - z
        walker.goToPlace({ position: [x, y, z], look: [-0.1, Math.atan2(-dx, -dz)], isFlying: true })
        drawFrame(1 / 30)
        drawFrame(1 / 30)
        if (!cars.seen[car]) continue
        window.inspect.traffic.isRunning = false
        return `car ${car} body ${cars.body[car]} at ${cars.x[car].toFixed(0)},${cars.z[car].toFixed(0)} speed ${cars.speed[car].toFixed(1)} turn ${turned.toFixed(1)} step ${step}`
      }
    }
  }
  return 'nothing found'
}

/** Milliseconds of the driving cars per picture, middle and mean of many */
function measure() {
  const { traffic, camera, sight, walker } = window.inspect
  traffic.isRunning = true
  const times = []
  for (let i = 0; i < 1500; i++) {
    const start = performance.now()
    for (let k = 0; k < 4; k++) traffic.update({ seconds: 1 / 60, camera, sight, place: walker.place })
    times.push((performance.now() - start) / 4)
  }
  times.sort((a, b) => a - b)
  return `middle ${times[750].toFixed(3)} mean ${(times.reduce((a, b) => a + b) / 1500).toFixed(3)} 99 % ${times[1485].toFixed(3)}`
}
