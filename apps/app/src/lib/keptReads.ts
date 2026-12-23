import type { KeptReadsStore } from '@lyftr/shared'

// Only the web export keeps its reads (keptReads.web.ts); the native apps ask the server every time.
// Whose whole catalog is kept, in which language, and since when.
export const CATALOG_KEY = 'lyftr_catalog_kept'

export const keptReads: KeptReadsStore | undefined = undefined
