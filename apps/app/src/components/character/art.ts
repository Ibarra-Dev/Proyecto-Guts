import type { ImageSourcePropType } from 'react-native'

// The chick's five forms, in order. Drawn by design/pollito/art.js; 690x669 with a clear background.
export const POLLITO: readonly ImageSourcePropType[] = [
  require('../../../assets/character/pollito-1.webp'),
  require('../../../assets/character/pollito-2.webp'),
  require('../../../assets/character/pollito-3.webp'),
  require('../../../assets/character/pollito-4.webp'),
  require('../../../assets/character/pollito-5.webp'),
]
export const ART_RATIO = 690 / 669

export const STAGE_KEYS = ['character.stage.1', 'character.stage.2', 'character.stage.3', 'character.stage.4', 'character.stage.5'] as const

// A stage from the server as an index into the two lists above, whatever it sends.
export const stageIndex = (stage: number): number => Math.max(0, Math.min(POLLITO.length, Math.round(stage) || 1) - 1)
