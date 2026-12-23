import type { ImageSourcePropType } from 'react-native'

// The chick's five forms, in order: at rest, the lids to lay over his open eyes, and cheering. One form's
// three pictures share a canvas (760x855, feet in the same place), so they swap without a jump.
// Modelled in Blender by design/pollito.
export interface Form {
  rest: ImageSourcePropType
  shut: ImageSourcePropType
  cheer: ImageSourcePropType
}
export const POLLITO: readonly Form[] = [
  { rest: require('../../../assets/character/pollito-1.webp'), shut: require('../../../assets/character/pollito-1-shut.webp'), cheer: require('../../../assets/character/pollito-1-cheer.webp') },
  { rest: require('../../../assets/character/pollito-2.webp'), shut: require('../../../assets/character/pollito-2-shut.webp'), cheer: require('../../../assets/character/pollito-2-cheer.webp') },
  { rest: require('../../../assets/character/pollito-3.webp'), shut: require('../../../assets/character/pollito-3-shut.webp'), cheer: require('../../../assets/character/pollito-3-cheer.webp') },
  { rest: require('../../../assets/character/pollito-4.webp'), shut: require('../../../assets/character/pollito-4-shut.webp'), cheer: require('../../../assets/character/pollito-4-cheer.webp') },
  { rest: require('../../../assets/character/pollito-5.webp'), shut: require('../../../assets/character/pollito-5-shut.webp'), cheer: require('../../../assets/character/pollito-5-cheer.webp') },
]
export const ART_RATIO = 760 / 855

export const STAGE_KEYS = ['character.stage.1', 'character.stage.2', 'character.stage.3', 'character.stage.4', 'character.stage.5'] as const

// A stage from the server as an index into the two lists above, whatever it sends.
export const stageIndex = (stage: number): number => Math.max(0, Math.min(POLLITO.length, Math.round(stage) || 1) - 1)
