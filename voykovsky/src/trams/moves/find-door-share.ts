/** Seconds after the stop until the doors move, how long they take, and seconds before leaving when they begin to close */
const doors = { wait: 1.2, open: 1.6, close: 4, shut: 1.7 }

/** 0 closed, 1 open, for a tram that has stood for some seconds and leaves in others */
export function findDoorShare({ since, until }: { since: number; until: number }) {
  const opened = Math.min(Math.max((since - doors.wait) / doors.open, 0), 1)
  const closing = Math.min(Math.max((until - doors.close + doors.shut) / doors.shut, 0), 1)
  const share = Math.min(opened, closing)
  return share * share * (3 - 2 * share)
}
