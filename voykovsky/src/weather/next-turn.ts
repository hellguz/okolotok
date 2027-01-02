/** Lets the page answer and paint before the work goes on; unlike a timer without a least wait, also in tabs that nobody looks at */
export function nextTurn() {
  return new Promise<void>((resolve) => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = () => {
      port1.close()
      resolve()
    }
    port2.postMessage(undefined)
  })
}
