interface Part<Tag extends keyof HTMLElementTagNameMap> {
  tag: Tag
  /** Class names */
  name?: string
  text?: string
  attributes?: Record<string, string>
  children?: (Node | string)[]
}

/** An element with its class, text, attributes and children */
export function createPart<Tag extends keyof HTMLElementTagNameMap>({ tag, name, text, attributes = {}, children = [] }: Part<Tag>) {
  const part = document.createElement(tag)
  if (name) part.className = name
  if (text !== undefined) part.textContent = text
  for (const [key, value] of Object.entries(attributes)) part.setAttribute(key, value)
  part.append(...children)
  return part
}
