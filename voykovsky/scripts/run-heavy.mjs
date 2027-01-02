/** Runs a heavy command without a browser, such as a bake, in the shared queue at low priority; run: node scripts/run-heavy.mjs <command> [arguments] */
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { waitForSlot } from './wait-for-slot.mjs'

const [command, ...args] = process.argv.slice(2)
if (!command) throw new Error('Give the command to run')
const releaseSlot = await waitForSlot({ kind: 'bake' })
// not spawnSync: it would stop the timer that lets the next job start, and bakes would run one at a time
const [status] = await once(spawn(command, args, { stdio: 'inherit' }), 'exit')
releaseSlot()
process.exitCode = status ?? 1
