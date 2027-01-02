import { localItems } from './storage/place-items'

const key = 'start step'
/** Milliseconds between two notes of the same step */
const pause = 1000

/** Writes down what the start is busy with, so that a start which the device breaks off can tell the next one where it was, and shows it in a small line on phones */
export class StartReport {
  /** What the last start was busy with when the device closed the page */
  readonly stopped: string | undefined
  private readonly line: HTMLElement | undefined
  private step = ''
  private writtenAt = 0
  private isOver = false

  constructor({ isShown }: { isShown: boolean }) {
    this.stopped = localItems.getItem(key) ?? undefined
    localItems.removeItem(key)
    // whoever leaves or hides the page breaks off the start themselves
    window.addEventListener('pagehide', () => localItems.removeItem(key))
    document.addEventListener('visibilitychange', () => document.hidden && localItems.removeItem(key))
    this.line = isShown ? createLine() : undefined
  }

  write({ step, detail }: { step: string; detail?: string }) {
    const now = performance.now()
    if (this.isOver || (step === this.step && now - this.writtenAt < pause)) return
    this.step = step
    this.writtenAt = now
    const text = [`${step}${detail ? `, ${detail}` : ''}`, `${Math.round(now / 1000)} s`, describeMemory()].filter((part) => part !== '').join(' · ')
    if (!document.hidden) localItems.setItem(key, text)
    if (this.line) this.line.textContent = text
  }

  finish() {
    this.isOver = true
    localItems.removeItem(key)
    this.line?.remove()
  }
}

/** Above the credit, out of the way of the loading screen */
function createLine() {
  const line = document.createElement('div')
  line.setAttribute('aria-hidden', 'true')
  line.style.cssText = 'position:fixed;left:20px;right:20px;bottom:calc(44px + env(safe-area-inset-bottom));z-index:21;color:#ffffff8c;font-size:11px;pointer-events:none'
  document.body.append(line)
  return line
}

/** Memory of the script, which only some browsers tell */
function describeMemory() {
  const memory: unknown = Reflect.get(performance, 'memory')
  return typeof memory === 'object' && memory !== null ? `${Math.round(Number(Reflect.get(memory, 'usedJSHeapSize')) / 1e6)} MB of script memory` : ''
}
