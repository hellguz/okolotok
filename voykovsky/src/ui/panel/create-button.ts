import { createIcon } from './create-icon'
import { createPart } from './create-part'
import type { IconName } from './icons'

/** A button with an icon, a text or both; without a text its label is read out and shown as a tooltip */
export function createButton({ label, icon, name = 'button', isBare = false, press }: { label: string; icon?: IconName; name?: string; isBare?: boolean; press: () => void }) {
  const button = createPart({ tag: 'button', name, attributes: { type: 'button', ...(isBare && { 'aria-label': label, title: label }) } })
  if (icon) button.append(createIcon(icon))
  if (!isBare) button.append(createPart({ tag: 'span', text: label }))
  button.addEventListener('click', press)
  return button
}
