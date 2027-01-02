import { icons, type IconName } from './icons'

const space = 'http://www.w3.org/2000/svg'

/** Decoration only: the element around it carries the words */
export function createIcon(name: IconName) {
  const icon = document.createElementNS(space, 'svg')
  icon.setAttribute('viewBox', '0 0 24 24')
  icon.setAttribute('class', 'icon')
  icon.setAttribute('aria-hidden', 'true')
  icon.innerHTML = icons[name]
  return icon
}
