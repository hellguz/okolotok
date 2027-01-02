import type { Walker } from '../player/walker'

/** Pixels from the middle of the stick to its edge */
const stickReach = 60
/** Radians per pixel dragged */
const turnSpeed = 0.005

/** Left half of the screen, or of what the settings panel leaves free: walk, right half: look around, and buttons for viewpoints, flight and the settings; pictures of scripts have no settings */
export function createTouchControls({ walker, element, settings }: { walker: Walker; element: HTMLElement; settings: HTMLElement | undefined }) {
  const controls = new TouchControls(walker)
  const controller = new AbortController()
  const { signal } = controller
  element.addEventListener('pointerdown', (event) => controls.press(event), { signal })
  element.addEventListener('pointermove', (event) => controls.move(event), { signal })
  for (const end of ['pointerup', 'pointercancel'] as const) element.addEventListener(end, (event) => controls.release(event), { signal })
  const buttons = document.createElement('div')
  buttons.className = 'touch-buttons'
  buttons.append(createButton({ label: 'Next view', press: () => walker.goToNextView() }), createButton({ label: 'Fly', press: () => pressKey('KeyF') }), ...(settings ? [settings] : []))
  document.body.append(buttons, controls.stick)
  return () => {
    controller.abort()
    buttons.remove()
    controls.stick.remove()
  }
}

class TouchControls {
  readonly stick = document.createElement('div')
  private knob = document.createElement('i')
  private walker: Walker
  private walking: { id: number; x: number; y: number } | null = null
  private looking: { id: number; x: number; y: number } | null = null

  constructor(walker: Walker) {
    this.walker = walker
    this.stick.className = 'stick'
    this.stick.hidden = true
    this.stick.append(this.knob)
  }

  press({ pointerId: id, clientX: x, clientY: y }: PointerEvent) {
    if (x > findMiddle()) {
      this.looking ??= { id, x, y }
      return
    }
    if (this.walking) return
    this.walking = { id, x, y }
    this.stick.hidden = false
    this.stick.style.left = `${x}px`
    this.stick.style.top = `${y}px`
    this.knob.style.transform = ''
  }

  move({ pointerId, clientX, clientY }: PointerEvent) {
    if (pointerId === this.walking?.id) this.push(clientX - this.walking.x, clientY - this.walking.y)
    if (pointerId !== this.looking?.id) return
    this.walker.turn({ yaw: (this.looking.x - clientX) * turnSpeed, pitch: (this.looking.y - clientY) * turnSpeed })
    this.looking = { id: pointerId, x: clientX, y: clientY }
  }

  release({ pointerId }: PointerEvent) {
    if (pointerId === this.looking?.id) this.looking = null
    if (pointerId !== this.walking?.id) return
    this.walking = null
    this.stick.hidden = true
    this.walker.steer([0, 0])
  }

  private push(dx: number, dy: number) {
    const share = 1 / Math.max(Math.hypot(dx, dy), stickReach)
    this.knob.style.transform = `translate(${dx * share * stickReach}px, ${dy * share * stickReach}px)`
    this.walker.steer([dx * share, -dy * share])
  }
}

/** Between walking and looking around; held sideways, the open settings panel stands at the left */
function findMiddle() {
  const panel = document.querySelector('.settings-panel')?.getBoundingClientRect()
  const taken = panel && panel.width < innerWidth * 0.7 ? panel.right : 0
  return (taken + innerWidth) / 2
}

function createButton({ label, press }: { label: string; press: () => void }) {
  const button = document.createElement('button')
  button.textContent = label
  button.addEventListener('click', press)
  return button
}

/** The buttons do the same as the keys of a computer */
function pressKey(code: string) {
  for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code }))
}
