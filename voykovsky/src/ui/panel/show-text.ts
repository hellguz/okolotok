/** Touches the page only when the text is another one */
export function showText({ part, text }: { part: Element; text: string }) {
  if (part.textContent !== text) part.textContent = text
}
