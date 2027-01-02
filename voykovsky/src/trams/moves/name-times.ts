import type { TramKindName } from './plan-day'
import type { PathName } from './route-list'

/** Key of the times of a kind of tram on a way */
export function nameTimes({ kind, path }: { kind: TramKindName; path: PathName }) {
  return `${kind} ${path}`
}
