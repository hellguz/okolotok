/** Whether letters belong to a text field or a list */
export function isTyping(target: EventTarget | null) {
  return target instanceof HTMLSelectElement || (target instanceof HTMLInputElement && target.type === 'text')
}
