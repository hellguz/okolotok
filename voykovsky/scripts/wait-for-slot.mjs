import { createServer } from 'node:net'
import { constants, freemem, setPriority } from 'node:os'

const gigabyte = 1024 ** 3
/** One listener per port; a port is free again when its program ends, however it ends, so no slot can stay taken by a crash. One render takes about 5 GB (page and graphics part together). The memory is what the job takes plus a rest that keeps the computer usable; settleMs is how long a job needs to take its memory, and no other job of its kind starts before that. Windows counts its own file cache (seen: 11 GB) as used and gives it back only when a program asks, so a job that would run as the only one starts with onlyMemory */
const queues = {
  render: { ports: [47615, 47616, 47626], turnPort: 47613, firstPort: 47612, freeMemory: 9 * gigabyte, onlyMemory: 4 * gigabyte, settleMs: 40000 },
  preview: { ports: [47620, 47621, 47622], turnPort: 47623, firstPort: 47624, freeMemory: 2.5 * gigabyte, settleMs: 5000 },
  bake: { ports: [47617, 47618, 47619, 47628, 47629, 47630], turnPort: 47614, firstPort: 47625, freeMemory: 3 * gigabyte, settleMs: 5000 },
}
const retryMs = 3000
/** Speed measurements need every slot at once, so they ask more often from the start */
const aloneRetryMs = 1000
/** Whoever asks most often wins, so every program asks more and more often the longer it waits; nobody starves */
const agingMs = 3 * 60000
const shortestRetryMs = 80
/** SLOT_FIRST=1 goes before all others: only for the checks of the build that the user gets next */
const isFirst = process.env.SLOT_FIRST === '1'
const firstRetryMs = 60
const longestWaitMs = 90 * 60000
/** A measurement that finds too little memory lets the others work for a while */
const restMs = 120000

/** Waits until this program may do its heavy job (kind render, preview or bake), across all copies of the project; isAlone also waits until no other job of its kind runs, for measuring speed. Resolves to the function that gives the slot back; its port tells the slots apart */
export async function waitForSlot({ kind, isAlone = false }) {
  const { ports, turnPort, firstPort, freeMemory, onlyMemory = freeMemory, settleMs } = queues[kind]
  // programs started from here, such as Chrome, inherit the low priority
  if (!isAlone) setPriority(constants.priority.PRIORITY_BELOW_NORMAL)
  const locks = []
  const turn = []
  const first = []
  const started = Date.now()
  let isTold = false
  for (;;) {
    if (await mayTry({ first, turn, firstPort })) await takeFreeSlots({ locks, turn, isAlone, ports, turnPort })
    const isEnough = locks.length === (isAlone ? ports.length : 1)
    const hasMemory = freemem() >= freeMemory || (isEnough && freemem() >= onlyMemory && await isOnlyOne({ locks, ports }))
    if (isEnough && hasMemory) {
      if (isAlone) release(turn)
      else releaseLater({ locks: turn, delayMs: settleMs })
      release(first)
      return Object.assign(() => release([...locks.splice(0), ...turn.splice(0)]), { port: locks[0].address().port })
    }
    // a slot without enough memory goes back, so that a waiting program does not block the others
    if (isEnough) {
      release(locks)
      release(turn)
    }
    if (Date.now() - started > longestWaitMs) {
      release(locks)
      release(turn)
      release(first)
      throw new Error(`No ${kind} slot or not enough free memory for 90 minutes`)
    }
    if (!isTold) process.stderr.write(`Waiting for a ${kind} slot or for free memory\n`)
    isTold = true
    const isResting = isAlone && isEnough
    await new Promise((resolve) => setTimeout(resolve, isResting ? restMs : getRetryMs({ isAlone, waitedMs: Date.now() - started })))
  }
}

function getRetryMs({ isAlone, waitedMs }) {
  if (isFirst) return firstRetryMs
  const startMs = isAlone ? aloneRetryMs : retryMs + Math.random() * 1000
  return Math.max(shortestRetryMs, startMs / (1 + waitedMs / agingMs) ** 2)
}

/** While a job that goes first waits, it holds the first port and no other job starts; a measurement that already has the turn goes on */
async function mayTry({ first, turn, firstPort }) {
  if (first.length || turn.length) return true
  const firstLock = await tryLock(firstPort)
  if (!firstLock) return isFirst
  if (isFirst) first.push(firstLock)
  else release([firstLock])
  return true
}

/** A measurement takes the turn port together with its first slot: from then on no other job starts until it has all slots, so it waits only for the jobs that already run. While all slots are busy nobody holds the turn, so measurements in a row leave gaps for the others */
async function takeFreeSlots({ locks, turn, isAlone, ports, turnPort }) {
  if (!turn.length) {
    const turnLock = await tryLock(turnPort)
    if (!turnLock) return
    await addFreePorts({ locks, ports, count: 1 })
    if (!locks.length) return release([turnLock])
    turn.push(turnLock)
    if (!isAlone) return
  }
  await addFreePorts({ locks, ports, count: ports.length })
}

async function isOnlyOne({ locks, ports }) {
  const others = []
  await addFreePorts({ locks: others, ports, count: ports.length })
  const count = locks.length + others.length
  release(others)
  return count === ports.length
}

async function addFreePorts({ locks, ports, count }) {
  for (const port of ports) {
    if (locks.length >= count) return
    const lock = await tryLock(port)
    if (lock) locks.push(lock)
  }
}

/** Neither the lock nor the timer keeps a finished program alive */
function releaseLater({ locks, delayMs }) {
  for (const lock of locks) lock.unref()
  setTimeout(() => release(locks), delayMs).unref()
}

function release(locks) {
  for (const lock of locks.splice(0)) lock.close()
}

function tryLock(port) {
  return new Promise((resolve) => {
    const lock = createServer()
    lock.once('error', () => resolve(undefined))
    lock.listen(port, '127.0.0.1', () => resolve(lock))
  })
}
