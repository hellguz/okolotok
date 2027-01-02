const id = 'report'
const buttonStyle = 'min-height:44px;padding:0 14px;border:1px solid light-dark(#cfcfcf,#3d3d3d);border-radius:0;background:light-dark(#fff,#000);color:inherit;font:inherit'

/** A short text over the picture after the page froze, with buttons that copy the report, do what was left out, and take the text away */
export function showFreezeNote({ text, lines, action }: { text: string; /** Of the report */ lines: () => string[]; action?: { label: string; run: () => void } }) {
  document.getElementById(id)?.remove()
  const box = document.createElement('div')
  box.id = id
  box.setAttribute('role', 'status')
  box.style.cssText = 'position:fixed;left:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));z-index:22;max-width:460px;margin:0 auto;padding:14px 16px;box-sizing:border-box;border:1px solid light-dark(#cfcfcf,#3d3d3d);background:light-dark(#fff,#000);color:light-dark(#111,#f4f4f4);user-select:text;-webkit-user-select:text'
  const words = document.createElement('p')
  words.style.cssText = 'margin:0 0 12px'
  words.textContent = text
  const row = document.createElement('div')
  row.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px'
  const copy = createButton({ label: 'Copy report', run: () => void copyReport({ button: copy, box, lines: lines() }) })
  if (action) row.append(createButton({ label: action.label, run: () => { box.remove(); action.run() } }))
  row.append(copy, createButton({ label: 'Close', run: () => box.remove() }))
  box.append(words, row)
  document.body.append(box)
}

function createButton({ label, run }: { label: string; run: () => void }) {
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = label
  button.style.cssText = buttonStyle
  button.addEventListener('click', run)
  return button
}

/** Where the browser does not let the page copy, the report is shown to be copied by hand */
async function copyReport({ button, box, lines }: { button: HTMLButtonElement; box: HTMLElement; lines: string[] }) {
  try {
    await navigator.clipboard.writeText(lines.join('\n'))
    button.textContent = 'Copied'
  } catch {
    const text = document.createElement('pre')
    text.style.cssText = 'max-height:40vh;overflow:auto;white-space:pre-wrap;word-break:break-word;font-size:11px'
    text.textContent = lines.join('\n')
    box.append(text)
    button.disabled = true
  }
}
