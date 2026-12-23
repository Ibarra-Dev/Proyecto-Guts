import type { TFunction } from 'i18next'
import type { ImageSourcePropType } from 'react-native'

// One form's three pictures: at rest, the lids to lay over open eyes, and cheering. They share a canvas
// (760x855, feet in the same place), so they swap without a jump. Modelled in Blender by design/character.
export interface Form {
  rest: ImageSourcePropType
  shut: ImageSourcePropType
  cheer: ImageSourcePropType
}

/** In the order they are offered. The server keeps the same names (SetCharacterRequest). */
export const ANIMALS = ['pollito', 'lobito'] as const
export type Animal = (typeof ANIMALS)[number]

// Five forms each, in order.
export const ART: Record<Animal, readonly Form[]> = {
  pollito: [
    { rest: require('../../../assets/character/pollito/1.webp'), shut: require('../../../assets/character/pollito/1-shut.webp'), cheer: require('../../../assets/character/pollito/1-cheer.webp') },
    { rest: require('../../../assets/character/pollito/2.webp'), shut: require('../../../assets/character/pollito/2-shut.webp'), cheer: require('../../../assets/character/pollito/2-cheer.webp') },
    { rest: require('../../../assets/character/pollito/3.webp'), shut: require('../../../assets/character/pollito/3-shut.webp'), cheer: require('../../../assets/character/pollito/3-cheer.webp') },
    { rest: require('../../../assets/character/pollito/4.webp'), shut: require('../../../assets/character/pollito/4-shut.webp'), cheer: require('../../../assets/character/pollito/4-cheer.webp') },
    { rest: require('../../../assets/character/pollito/5.webp'), shut: require('../../../assets/character/pollito/5-shut.webp'), cheer: require('../../../assets/character/pollito/5-cheer.webp') },
  ],
  lobito: [
    { rest: require('../../../assets/character/lobito/1.webp'), shut: require('../../../assets/character/lobito/1-shut.webp'), cheer: require('../../../assets/character/lobito/1-cheer.webp') },
    { rest: require('../../../assets/character/lobito/2.webp'), shut: require('../../../assets/character/lobito/2-shut.webp'), cheer: require('../../../assets/character/lobito/2-cheer.webp') },
    { rest: require('../../../assets/character/lobito/3.webp'), shut: require('../../../assets/character/lobito/3-shut.webp'), cheer: require('../../../assets/character/lobito/3-cheer.webp') },
    { rest: require('../../../assets/character/lobito/4.webp'), shut: require('../../../assets/character/lobito/4-shut.webp'), cheer: require('../../../assets/character/lobito/4-cheer.webp') },
    { rest: require('../../../assets/character/lobito/5.webp'), shut: require('../../../assets/character/lobito/5-shut.webp'), cheer: require('../../../assets/character/lobito/5-cheer.webp') },
  ],
}
export const FORMS = 5
export const ART_RATIO = 760 / 855

/** An animal this version has no pictures of, or none at all from an older server, is the first one. */
export const animalOf = (name: string | undefined): Animal => ANIMALS.find((a) => a === name) ?? ANIMALS[0]

// A stage from the server as an index into the five forms, whatever it sends.
export const stageIndex = (stage: number): number => Math.max(0, Math.min(FORMS, Math.round(stage) || 1) - 1)

const GROWN = ['character.stage.2', 'character.stage.3', 'character.stage.4', 'character.stage.5'] as const
/** Each animal is born its own way; from there on they train under the same names. */
export const formName = (t: TFunction, animal: Animal, form: number): string => t(form === 0 ? `character.born.${animal}` : GROWN[form - 1])
