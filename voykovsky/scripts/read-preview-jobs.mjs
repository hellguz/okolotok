import { parseArgs } from 'node:util'

const options = {
  at: { type: 'string' }, radius: { type: 'string' }, camera: { type: 'string', multiple: true }, wall: { type: 'string', multiple: true }, sign: { type: 'string', multiple: true }, plan: { type: 'boolean' },
  car: { type: 'string', multiple: true }, tram: { type: 'string', multiple: true }, object: { type: 'string', multiple: true },
  off: { type: 'string' }, width: { type: 'string' }, height: { type: 'string' }, name: { type: 'string' },
}
/** These hold for the whole start, wherever they stand */
const shared = { out: { type: 'string' }, full: { type: 'boolean' }, trees: { type: 'boolean' }, 'no-cars': { type: 'boolean' }, date: { type: 'string' }, hour: { type: 'string' }, leaves: { type: 'string' }, look: { type: 'string' }, weather: { type: 'string' }, temperature: { type: 'string' }, wind: { type: 'string' }, windDirection: { type: 'string' }, precipitation: { type: 'string' }, snow: { type: 'string' }, slush: { type: 'string' }, ice: { type: 'string' }, frost: { type: 'string' }, water: { type: 'string' }, mud: { type: 'string' }, litter: { type: 'string' }, fluff: { type: 'string' }, pollen: { type: 'string' }, chip: { type: 'string' }, stats: { type: 'boolean' }, help: { type: 'boolean' } }
const usualRadius = 40
const usualWidth = 960
/** Metres in front of a wall from which it is drawn, so that only what stands closer covers it, and how far behind it things still show */
const [usualOff, behind] = [15, 40]

/** Turns the command line into shots with a name, a picture size and a view or an item, and the settings for all of them; jobs are separated by --then */
export function readPreviewJobs({ args, area, signs }) {
  const groups = args.reduce((all, arg) => (arg === '--then' ? [...all, []] : [...all.slice(0, -1), [...all.at(-1), arg]]), [[]])
  const jobs = groups.map((group) => parseArgs({ args: joinNegative(group), options: { ...options, ...shared }, strict: true }).values)
  const settings = Object.assign({}, ...jobs.map((job) => Object.fromEntries(Object.entries(job).filter(([key]) => key in shared))))
  if (settings.help) return { settings, shots: [] }
  const shots = jobs.flatMap((job, i) => readJob({ job, area, signs }).map((shot, k) => ({ ...shot, name: `${job.name ?? (jobs.length > 1 ? `${i + 1}` : '')}${job.name || jobs.length > 1 ? '-' : ''}${shot.name}${isRepeated(shot, k, job) ? `-${k + 1}` : ''}` })))
  if (shots.length === 0) throw new Error('Nothing to show: give --at, --camera, --wall, --sign, --car or --object')
  const names = new Set(shots.map(({ name }) => name))
  if (names.size < shots.length) throw new Error(`Two pictures have the same name: ${[...names].join(', ')}`)
  return { settings, shots }
}

function isRepeated({ name }, _, job) {
  return name === 'camera' && (job.camera?.length ?? 0) > 1
}

/** parseArgs takes "-10,20" for an option of its own */
function joinNegative(args) {
  return args.reduce((all, arg) => (/^-[\d.]/.test(arg) && all.at(-1)?.startsWith('--') ? [...all.slice(0, -1), `${all.at(-1)}=${arg}`] : [...all, arg]), [])
}

function readJob({ job, area, signs }) {
  const radius = readNumbers({ text: job.radius ?? String(usualRadius), name: '--radius', least: 1 })[0]
  const at = job.at && readNumbers({ text: job.at, name: '--at', least: 2 })
  const width = Number(job.width ?? usualWidth)
  const size = [width, Number(job.height ?? Math.round(width / 1.6))]
  const circle = at && [...at.slice(0, 2), radius]
  const cameras = (job.camera ?? []).map((text) => readCamera({ text, circle, radius, size }))
  const walls = (job.wall ?? []).map((text) => readWall({ text, job, circle, width, area }))
  const labels = (job.sign ?? []).map((id) => readSign({ id, job, circle, width, size, area, signs }))
  const cars = (job.car ?? []).flatMap((text) => readCar({ text, size }))
  const objects = (job.object ?? []).flatMap((text) => readObject({ text, size }))
  const trams = (job.tram ?? []).map((text, i) => readTram({ text, i, size }))
  const shots = [...cameras, ...walls, ...labels, ...cars, ...trams, ...objects]
  if (!circle) {
    if (job.plan) throw new Error('--plan needs --at')
    return shots
  }
  if (shots.length === 0 || job.plan) shots.push({ name: 'plan', size: [width, width], view: createPlan(circle, width) })
  if (shots.length === 1 && !job.plan) shots.push({ name: 'overview', size, view: createOverview({ circle, size, area }) })
  return shots
}

function readCamera({ text, circle, radius, size }) {
  const [x, y, z, heading = 0, pitch = 0, fov = 65] = readNumbers({ text, name: '--camera', least: 3 })
  const ahead = (heading * Math.PI) / 180
  // without --at the place in front of the camera
  const own = [x + (Math.sin(ahead) * radius) / 2, z - (Math.cos(ahead) * radius) / 2, radius]
  return { name: 'camera', size, view: { circle: circle ?? own, place: [x, y, z], isAboveGround: text.split(',')[1].trim().startsWith('+'), heading, pitch, fov, size } }
}

function readWall({ text, job, circle, width, area }) {
  const [id, edge, part = 1, from, to] = readNumbers({ text, name: '--wall', least: 2 })
  const wall = findWall({ area, id, edge, part })
  const range = [from ?? -1.5, to ?? wall.length + 1.5]
  return { name: `wall-${id}-${edge}${part > 1 ? `-${part}` : ''}`, ...facing({ wall, range, heights: [-1, wall.building.height + 4], off: Number(job.off ?? usualOff), circle, width }) }
}

function readSign({ id, job, circle, width, size, area, signs }) {
  const sign = signs.walls.find((sign) => sign.id === id)
  if (sign) {
    const wall = findWall({ area, id: Number(sign.building), edge: sign.edge, part: sign.part })
    const y = sign.y ?? 3
    const across = Math.max(sign.size[0] + 2, 4)
    return { name: `sign-${id}`, ...facing({ wall, range: [sign.at - across / 2, sign.at + across / 2], heights: [y - across * 0.31, y + across * 0.31], off: Number(job.off ?? 4), circle, width }) }
  }
  const board = signs.boards.find((board) => board.id === id)
  if (!board) throw new Error(`There is no sign ${id} in signs.json`)
  const distance = Number(job.off ?? Math.max(...board.size) * 1.6 + 2)
  const place = [board.x + Math.sin(board.angle) * distance, Math.max(board.spot[1], 1), board.z + Math.cos(board.angle) * distance]
  return { name: `sign-${id}`, size, view: { circle: circle ?? [board.x, board.z, usualRadius], place, isAboveGround: true, heading: (-board.angle * 180) / Math.PI, pitch: 0, fov: 45, size } }
}

function findWall({ area, id, edge, part }) {
  const building = area.buildings.filter((building) => building.id === id)[part - 1]
  if (!building) throw new Error(`There is no building ${id}${part > 1 ? ` with ${part} parts` : ''}`)
  const { points } = building.rings[0]
  if (!points[edge]) throw new Error(`Building ${id} has the walls 0 to ${points.length - 1}, not ${edge}`)
  const [a, b] = [points[edge], points[(edge + 1) % points.length]]
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  return { building, start: a, length, along: [(b[0] - a[0]) / length, (b[1] - a[1]) / length] }
}

/** Flat picture of a piece of a wall; range is metres along it, heights are above its ground */
function facing({ wall: { building, start, along, length }, range: [from, to], heights: [low, high], off, circle, width }) {
  const outwards = [along[1], -along[0]]
  const middle = (from + to) / 2
  const [x, z] = [0, 1].map((axis) => start[axis] + along[axis] * middle)
  const y = building.ground + (low + high) / 2
  const [across, up] = [to - from, high - low]
  const size = [width, Math.max(Math.round((width * up) / across), 80)]
  const heading = (Math.atan2(-outwards[0], outwards[1]) * 180) / Math.PI
  const view = { circle: circle ?? [x, z, Math.max(Math.min(across, length) / 2 + 8, usualRadius)], place: [x + outwards[0] * off, y, z + outwards[1] * off], isAboveGround: false, heading, pitch: 0, fov: 40, flat: { width: across, height: up, depth: off + behind }, focus: [x, y, z], size }
  return { size, view }
}

function createPlan([x, z, radius], width) {
  return { circle: [x, z, radius], place: [x, 150, z], isAboveGround: true, heading: 0, pitch: -90, fov: 30, flat: { width: radius * 2, height: radius * 2, depth: 300 }, size: [width, width] }
}

/** From the south-west, where the sun stands in the afternoon, and above the roofs around */
function createOverview({ circle: [x, z, radius], size, area }) {
  const roofs = area.buildings.filter(({ rings }) => rings[0].points.some(([a, b]) => Math.hypot(a - x, b - z) < radius * 1.5)).map(({ height }) => height)
  const height = Math.max(radius * 0.9, ...roofs.map((roof) => roof + 12))
  const back = Math.max(radius * 1.35, height * 1.2)
  const pitch = (-Math.atan2(height * 0.85, back) * 180) / Math.PI
  return { circle: [x, z, radius], place: [x - back * Math.SQRT1_2, height, z + back * Math.SQRT1_2], isAboveGround: true, heading: 45, pitch, fov: 55, size }
}

/** Corner from the front, side and corner from the back */
function readCar({ text, size }) {
  const [name, paint = '0'] = text.split(',')
  return [['corner', -35, false], ['side', -90, true], ['back', 145, false]].map(([side, turn, isFlat]) => ({ name: `car-${name}-${side}`, size, item: { kind: 'car', name, paint: Number(paint), turn, isFlat } }))
}

/** name, doors 0-1, bend in radians, then x,y,z,heading,pitch,fov of a camera, or nothing for the whole tram from the corner */
function readTram({ text, i, size }) {
  const [name, doors = '0', bend = '0', ...closer] = text.split(',')
  return { name: `tram-${name}-${i}`, size, item: { kind: 'tram', name, doors: Number(doors), bend: Number(bend), turn: -35, isFlat: false, ...(closer.length === 6 && { closer: closer.map(Number) }) } }
}

function readObject({ text, size }) {
  const [name, design] = text.split(',')
  return [['corner', -35, false], ['front', 0, true]].map(([side, turn, isFlat]) => ({ name: `object-${name}-${side}`, size, item: { kind: 'object', name, ...(design !== undefined && { design: Number(design) }), turn, isFlat } }))
}

function readNumbers({ text, name, least }) {
  const numbers = text.split(',').map(Number)
  if (numbers.length < least || numbers.some(Number.isNaN)) throw new Error(`${name} cannot read ${text}`)
  return numbers
}
