import { localItems } from './storage/place-items'

const key = 'inUse'

/** True if the phone closed this page last time while it was being looked at, which it does without a word when memory runs out. A page that is left, hidden or loaded again takes its mark away */
export function noticeKilledPage() {
  const wasKilled = localItems.getItem(key) !== null
  mark()
  document.addEventListener('visibilitychange', mark)
  window.addEventListener('pagehide', unmark)
  window.addEventListener('pageshow', mark)
  return wasKilled
}

function mark() {
  if (document.visibilityState === 'hidden') unmark()
  else localItems.setItem(key, 'true')
}

function unmark() {
  localItems.removeItem(key)
}
