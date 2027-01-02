import { localItems } from '../../storage/place-items'

const key = 'panel'

/** Whether the visitor left the panel closed last time. A browser that keeps nothing always says no */
export function wasClosed() {
  try {
    return localItems.getItem(key) === 'closed'
  } catch {
    return false
  }
}

export function keepClosed(isClosed: boolean) {
  try {
    if (isClosed) localItems.setItem(key, 'closed')
    else localItems.removeItem(key)
  } catch {
    // blocked or full: the panel opens again on the next visit
  }
}
