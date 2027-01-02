import { config } from '../config'
import { packing } from '../textures/packing'
import { tasks, type Tasks } from './tasks'

/** More of them gain little, as the start also waits for other things */
const mostWorkers = 6
/** How often a worker whose script did not arrive is replaced, and the milliseconds before that */
const [mostReplaced, pause] = [6, 300]

interface Job { name: string; input: unknown; resolve: (result: any) => void; reject: (error: Error) => void }

/** A worker and the jobs it has been given, by their numbers */
interface Hand { worker: Worker; jobs: Map<number, Job> }

/** Runs long calculations beside the page, several at once. Call finish() when nothing more will come for a while */
export class Background {
  private waiting: Job[] = []
  private hands: Hand[] = []
  private most: number
  private ahead: number
  private given = 0
  private replaced = 0
  private isOver = false
  private whenKept: Promise<unknown>

  /** Each worker gets up to ahead jobs at once, so that it need not wait for a busy page after each of them. New results go into the store of the browser after whenKept, because packing them takes the processor seconds */
  constructor({ most = mostWorkers, ahead = 1, whenKept = Promise.resolve() }: { most?: number; ahead?: number; whenKept?: Promise<unknown> } = {}) {
    this.most = most
    this.ahead = ahead
    this.whenKept = whenKept
  }

  async run<Name extends keyof Tasks>(name: Name, input: Parameters<Tasks[Name]>[0]): Promise<Awaited<ReturnType<Tasks[Name]>>> {
    return new Promise<Awaited<ReturnType<Tasks[Name]>>>((resolve, reject) => {
      const job: Job = { name, input, resolve, reject }
      if (!config.start.hasWorkers) return job.resolve(Reflect.apply(tasks[name], undefined, [input]))
      this.isOver = false
      this.waiting.push(job)
      this.start()
      this.next()
    })
  }

  /** Each worker ends itself once it has nothing left to do and has kept its results */
  finish() {
    this.isOver = true
    this.dismiss()
  }

  /** All workers at once, or where they end early only as many as there is work for */
  private start() {
    const { mostWorkers: most, endsWorkers } = config.start
    const count = Math.min(Math.max(Math.floor(navigator.hardwareConcurrency / 2), 1), this.most, most)
    if (!endsWorkers && this.hands.length > 0) return
    while (this.hands.length < count && (!endsWorkers || this.hands.every(({ jobs }) => jobs.size > 0))) {
      this.addWorker()
      if (endsWorkers) return
    }
  }

  private addWorker() {
    const hand: Hand = { worker: startWorker(), jobs: new Map() }
    hand.worker.onmessage = ({ data }) => this.take({ hand, answer: data })
    hand.worker.onerror = ({ message }) => void this.replace({ hand, message })
    hand.worker.onmessageerror = () => void this.replace({ hand, message: 'its answer could not be read' })
    // painters wait for this at their end
    void packing.then((blocks) => hand.worker.postMessage({ blocks }))
    this.hands.push(hand)
  }

  private take({ hand, answer: { id, result, error } }: { hand: Hand; answer: { id: number; result?: unknown; error?: string } }) {
    const job = hand.jobs.get(id)
    if (!job) throw new Error('A background worker has answered a job that it was not given')
    hand.jobs.delete(id)
    if (error === undefined) job.resolve(result)
    else job.reject(new Error(`Background task ${job.name} failed: ${error}`))
    this.next()
  }

  /** The worker with the fewest jobs gets the next one */
  private next() {
    while (this.waiting.length > 0 && this.hands.length > 0) {
      const hand = this.hands.reduce((least, other) => (other.jobs.size < least.jobs.size ? other : least))
      const job = hand.jobs.size < this.ahead ? this.waiting.shift() : undefined
      if (!job) return
      const id = this.given++
      hand.jobs.set(id, job)
      hand.worker.postMessage({ id, name: job.name, input: job.input, keeps: config.start.keeps && import.meta.env.PROD })
    }
    if (this.isOver || config.start.endsWorkers) this.dismiss()
  }

  private dismiss() {
    if (this.waiting.length > 0) return
    const free = this.hands.filter(({ jobs }) => jobs.size === 0)
    this.hands = this.hands.filter(({ jobs }) => jobs.size > 0)
    const whenKept = config.start.endsWorkers ? Promise.resolve() : this.whenKept
    void whenKept.then(() => free.forEach(({ worker }) => worker.postMessage({ isLast: true })))
  }

  /** An error without a message means that the script of the worker did not arrive, as it happens on a weak connection; in the end the page does the work itself */
  private async replace({ hand, message }: { hand: Hand; message: string }) {
    hand.worker.terminate()
    this.hands = this.hands.filter((other) => other !== hand)
    const left = [...hand.jobs.values()]
    if (message) for (const { name, reject } of left) reject(new Error(`Background task ${name} failed: ${message}`))
    else this.waiting.unshift(...left)
    if (this.replaced++ < mostReplaced) {
      await new Promise((resolve) => setTimeout(resolve, pause))
      if (this.waiting.length > 0 || !this.isOver) this.addWorker()
    }
    // without any worker nobody else would take what is waiting
    if (this.hands.length === 0) for (const job of this.waiting.splice(0)) void runHere(job)
    this.next()
  }
}

async function runHere({ name, input, resolve, reject }: Job) {
  try {
    resolve(await Reflect.apply(Reflect.get(tasks, name), undefined, [input]))
  } catch (error) {
    reject(error instanceof Error ? error : new Error(String(error)))
  }
}

function startWorker() {
  return new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
}
