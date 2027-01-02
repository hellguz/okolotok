import { createButton } from './create-button'
import { createIcon } from './create-icon'
import { createPart } from './create-part'
import { FingerSliding } from './finger-sliding'
import type { IconName } from './icons'
import { isTyping } from './is-typing'
import { keepClosed, wasClosed } from './keep-closed'
import { lastPress } from './last-press'
import styles from './panel.css?inline'
import type { PageName, PanelSection, PanelStatus } from './panel-section'
import { SheetHandle } from './sheet-handle'
import { showText } from './show-text'
import { texts } from './texts'

/** Milliseconds between two looks at the model while the panel is open */
const pause = 250
/** The levels behind the first page, from what most people look for to what few need */
const levels = ['weather', 'picture', 'advanced'] as const
/** Keys that a focused slider uses itself; all others go on to the walker */
const sliderKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']

/** The frame around all sections: a panel at the side of a computer, a sheet at the bottom of a phone, and the buttons that open it. The first page leads to all others, and each of them leads back */
export class PanelShell {
  readonly element: HTMLElement
  readonly opener: HTMLButtonElement
  /** Opens and closes; on a phone it stands with the other touch buttons */
  readonly switcher = createButton({ label: texts.panel, name: 'panel-switcher', press: () => this.toggle() })
  /** Comes with the script, so that it also works with the small servers in scripts, which do not know css files */
  private readonly style = createPart({ tag: 'style', text: styles })
  private readonly face = createPart({ tag: 'span' })
  private readonly buttons: HTMLElement
  private readonly pages = new Map<PageName, HTMLElement>()
  private readonly links = new Map<PageName, HTMLButtonElement>()
  private readonly marks = new Map<PageName, HTMLElement>()
  private readonly title = createPart({ tag: 'h1' })
  private readonly back: HTMLButtonElement
  private readonly status: PanelStatus
  private readonly sections: { section: PanelSection; element: HTMLElement }[] = []
  private readonly controller = new AbortController()
  private readonly handle: SheetHandle
  private page: PageName = 'home'
  private timer: ReturnType<typeof setInterval> | undefined = undefined
  private icon: IconName | undefined = undefined
  private isRefreshing = false

  constructor({ status }: { status: PanelStatus }) {
    this.status = status
    this.back = createPart({ tag: 'button', name: 'back', attributes: { type: 'button', 'aria-label': texts.back }, children: [createIcon('left'), this.title] })
    this.back.addEventListener('click', () => this.goBack())
    for (const name of ['home', ...levels] as const) this.pages.set(name, createPart({ tag: 'div', name: `page ${name}`, attributes: { role: 'region', 'aria-label': texts.pages[name] } }))
    this.element = createPart({ tag: 'aside', name: 'settings-panel', attributes: { 'aria-label': texts.panel } })
    this.handle = new SheetHandle({ sheet: this.element, close: () => this.close() })
    const header = createPart({ tag: 'header', children: [status.element, this.back, createButton({ label: texts.close, icon: 'close', name: 'small', isBare: true, press: () => this.close() })] })
    this.element.append(this.handle.element, header, ...this.pages.values(), createPart({ tag: 'nav', children: levels.map((name) => this.createLink(name)) }))
    this.element.hidden = true
    this.opener = createPart({ tag: 'button', name: 'panel-opener', attributes: { type: 'button', title: texts.open, 'aria-label': texts.open }, children: [this.face] })
    this.opener.addEventListener('click', () => this.open())
    this.switcher.setAttribute('aria-expanded', 'false')
    this.buttons = createPart({ tag: 'div', name: 'panel-buttons', children: [this.opener, this.switcher] })
    this.showPage('home')
    const { signal } = this.controller
    new FingerSliding(this.element)
    this.element.addEventListener('keydown', (event) => this.keepKeys(event))
    this.element.addEventListener('click', (event) => this.notePress(event), { capture: true })
    this.element.addEventListener('input', () => this.refreshSoon())
    window.addEventListener('keydown', (event) => this.press(event), { signal, capture: true })
    document.head.append(this.style)
    document.body.append(this.buttons, this.element)
  }

  /** Puts a section at the end of its page and gives a function that takes it away again */
  addSection(section: PanelSection) {
    const isFolded = section.page === 'picture' || section.page === 'advanced'
    const element = isFolded ? foldSection(section) : createSection(section)
    const entry = { section, element }
    this.sections.push(entry)
    this.pages.get(section.page)?.append(element)
    if (!this.element.hidden) this.refresh()
    return () => {
      element.remove()
      this.sections.splice(this.sections.indexOf(entry), 1)
    }
  }

  /** Visitors see that there is a panel, until they close it */
  openAtStart() {
    if (!wasClosed()) this.show()
  }

  /** What the button tells while the panel is closed */
  showFace({ icon, text }: { icon: IconName; text: string }) {
    showText({ part: this.face, text })
    if (icon === this.icon) return
    this.icon = icon
    this.opener.querySelector('svg')?.remove()
    this.opener.prepend(createIcon(icon))
  }

  /** Brings what can be seen up to date */
  refresh() {
    if (this.page === 'home') this.status.refresh()
    for (const [name, mark] of this.marks) showText({ part: mark, text: this.status.tellAbout(name) })
    for (const { section, element } of this.sections) {
      const isSeen = section.page === this.page && (!(element instanceof HTMLDetailsElement) || element.open)
      if (isSeen) section.refresh?.()
    }
  }

  remove() {
    this.controller.abort()
    clearInterval(this.timer)
    this.element.remove()
    this.buttons.remove()
    this.switcher.remove()
    this.style.remove()
  }

  private open() {
    keepClosed(false)
    this.show()
  }

  private show() {
    if (!this.element.hidden) return
    this.showPage('home')
    this.element.hidden = false
    this.opener.hidden = true
    this.switcher.setAttribute('aria-expanded', 'true')
    this.timer = setInterval(() => this.refresh(), pause)
  }

  private close() {
    keepClosed(true)
    clearInterval(this.timer)
    // a focused slider would keep the keys from the walker
    if (document.activeElement instanceof HTMLElement && this.element.contains(document.activeElement)) document.activeElement.blur()
    this.element.hidden = true
    this.opener.hidden = false
    this.switcher.setAttribute('aria-expanded', 'false')
  }

  private press(event: KeyboardEvent) {
    if (event.code !== 'KeyG' || event.repeat || event.ctrlKey || event.metaKey || isTyping(event.target)) return
    this.toggle()
  }

  private toggle() {
    if (this.element.hidden) this.open()
    else this.close()
  }

  private createLink(name: Exclude<PageName, 'home'>) {
    const mark = createPart({ tag: 'span', name: 'mark' })
    const link = createPart({ tag: 'button', attributes: { type: 'button' }, children: [createPart({ tag: 'span', text: texts.pages[name] }), mark, createIcon('right')] })
    link.addEventListener('click', () => this.enter(name))
    this.links.set(name, link)
    this.marks.set(name, mark)
    return link
  }

  private enter(name: PageName) {
    this.showPage(name)
    this.back.focus({ preventScroll: true })
  }

  /** The keyboard goes on from the row that led here */
  private goBack() {
    const link = this.links.get(this.page)
    this.showPage('home')
    link?.focus({ preventScroll: true })
  }

  private showPage(name: PageName) {
    const isHome = name === 'home'
    this.page = name
    this.title.textContent = texts.pages[name]
    this.back.hidden = isHome
    this.status.element.hidden = !isHome
    this.element.classList.toggle('at-home', isHome)
    this.handle.lower({ isFixed: isHome })
    for (const [key, page] of this.pages) page.hidden = key !== name
    this.refresh()
  }

  /** The control with the focus gets its keys, and walking goes on with all others */
  private keepKeys(event: KeyboardEvent) {
    const { target, key } = event
    if (key === 'Escape' && target instanceof HTMLElement) {
      target.blur()
      return
    }
    const isSlider = target instanceof HTMLInputElement && target.type === 'range'
    if (isTyping(target) || (isSlider && sliderKeys.includes(key))) event.stopPropagation()
  }

  /** The model follows a button in the next frame, and so do the controls */
  private notePress({ target }: Event) {
    if (!(target instanceof Element) || !target.closest('button')) return
    lastPress.at = performance.now()
    this.refreshSoon()
  }

  /** Once in a frame, also while a slider is dragged */
  private refreshSoon() {
    if (this.isRefreshing) return
    this.isRefreshing = true
    requestAnimationFrame(() => {
      this.isRefreshing = false
      this.refresh()
    })
  }
}

function createSection({ title, isUntitled, extra, content }: PanelSection) {
  const heading = createPart({ tag: 'div', name: isUntitled ? 'heading unseen' : 'heading', children: [createPart({ tag: 'h2', text: title }), ...(extra ? [extra] : [])] })
  return createPart({ tag: 'section', children: [heading, ...content] })
}

function foldSection({ title, isOpen, extra, content, refresh }: PanelSection) {
  const element = createPart({ tag: 'details', children: [createPart({ tag: 'summary', children: [createPart({ tag: 'h2', text: title }), createIcon('right')] }), createPart({ tag: 'div', name: 'rows', children: [...(extra ? [extra] : []), ...content] })] })
  element.open = isOpen === true
  element.addEventListener('toggle', () => element.open && refresh?.())
  return element
}
