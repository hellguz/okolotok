import place from 'place-data'

/** Names of the two stores that the browser keeps for the next visit: downloads, and results of long calculations */
export const storeNames = { files: `${place.storage}walk-files`, results: `${place.storage}walk-results` }
/** Most megabytes of results that stay; the downloads are limited by their number, about 24 MB */
export const mostResults = 160
