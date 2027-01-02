// Pictures of walls or free places in the built app: node scripts/look-at-walls.mjs <build> <shots.json> <out folder>
// A shot is { name, wall: [building id, part, edge, metres along], distance, height, turn, tilt, fov, hour, size, hide } or has at: [x, z, height, heading, pitch] instead of a wall
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { App } from './app.mjs'

const [build, list, out] = process.argv.slice(2)
const shots = JSON.parse(readFileSync(list, 'utf8'))
mkdirSync(out, { recursive: true })
const app = new App({ build })
try {
  await app.open()
  process.stdout.write(`${await app.showView(1)}\n`)
  process.stdout.write(`signs without room: ${await app.page.evaluate(() => window.inspect.signs.lost.join(" "))}\n`)
  for (const shot of shots) {
    const [width, height] = shot.size ?? [1200, 700]
    await app.page.setViewportSize({ width, height })
    const until = await app.page.evaluate(placeCamera, shot)
    await app.page.waitForFunction((seconds) => Number(document.body.dataset.seconds) >= seconds, until, { timeout: 60000 })
    writeFileSync(join(out, `${shot.name}.png`), await app.page.screenshot({ type: 'png' }))
  }
} finally {
  await app.close()
}
for (const problem of app.problems) process.stdout.write(`problem: ${problem}\n`)

/** Runs in the app */
function placeCamera({ wall, at, distance = 12, height = 1.6, turn = 0, tilt = 0, fov = 50, hour = 15.5, hide = [] }) {
  const { camera, walker, area, heightAt, environment, cars, trees } = window.inspect
  const radians = Math.PI / 180
  cars.visible = !hide.includes('cars')
  trees.visible = !hide.includes('trees')
  if (window.lastHour !== hour) environment.change({ hour })
  window.lastHour = hour
  walker.update = () => {}
  let [x, z, up, heading, pitch] = at ?? []
  if (wall) {
    const [id, part, edge, metres] = wall
    const building = area.buildings.filter((b) => b.id === id)[(part || 1) - 1]
    const points = building.rings[0].points
    const [a, b] = [points[edge], points[(edge + 1) % points.length]]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const along = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
    const outwards = [along[1], -along[0]]
    x = a[0] + along[0] * metres + outwards[0] * distance
    z = a[1] + along[1] * metres + outwards[1] * distance
    heading = Math.atan2(-outwards[0], outwards[1]) / radians + turn
    ;[up, pitch] = [height, tilt]
  }
  camera.position.set(x, heightAt({ x, z }) + up, z)
  camera.rotation.set(pitch * radians, -heading * radians, 0, 'YXZ')
  camera.fov = fov
  camera.updateProjectionMatrix()
  return Number(document.body.dataset.seconds) + (window.settle ?? 2)
}
