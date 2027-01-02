/** What stands behind a shop window, in the order of the pictures of create-display-atlas.ts: four of 2.4 by 2.4 m, then eight of 2.4 by 1.2 m */
export const windowDisplays = ['women', 'men', 'flowers', 'cosmetics', 'shoes', 'books', 'bakery', 'glasses', 'jewellery', 'bags', 'ceramics', 'cafe'] as const

export type WindowDisplay = (typeof windowDisplays)[number]
