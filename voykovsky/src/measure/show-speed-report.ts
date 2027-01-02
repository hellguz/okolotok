/** Puts the finished table over the picture, where it can be read, copied or photographed, with a button that takes it away again and one that copies it. Returns a function that writes a line above the table, for how sending went */
export function showSpeedReport(lines: string[]) {
  document.querySelector('#speed-report')?.remove()
  const box = document.createElement('div')
  box.id = 'speed-report'
  box.style.cssText = 'position:fixed;inset:0;z-index:50;overflow:auto;padding:12px;background:#14181cf2;color:#fff;font:11px/1.4 ui-monospace,monospace;user-select:text;-webkit-user-select:text'
  const close = document.createElement('button')
  close.type = 'button'
  close.textContent = 'Close'
  close.style.cssText = 'position:sticky;top:0;float:right;min-width:64px;height:40px;border:0;border-radius:8px;font:15px system-ui,sans-serif'
  close.addEventListener('click', () => box.remove())
  const text = document.createElement('pre')
  text.style.cssText = 'margin:0;white-space:pre-wrap;word-break:break-word'
  text.textContent = lines.join('\n')
  const copy = document.createElement('button')
  copy.type = 'button'
  copy.textContent = 'Copy'
  copy.style.cssText = close.style.cssText
  copy.addEventListener('click', () => void navigator.clipboard?.writeText(lines.join('\n')).then(() => { copy.textContent = 'Copied' }, () => { copy.textContent = 'Not copied' }))
  const status = document.createElement('p')
  status.style.cssText = 'margin:0 0 8px;font:15px system-ui,sans-serif'
  status.textContent = 'Sending the table to the computer …'
  box.append(close, copy, status, text)
  document.body.append(box)
  return (told: string) => { status.textContent = told }
}
