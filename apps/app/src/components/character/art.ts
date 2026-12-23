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
export const ANIMALS = ['pollito', 'lobito', 'leoncito', 'gatito', 'toro', 'pitbull', 'doberman', 'pececito'] as const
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
  ],  leoncito: [
    { rest: require('../../../assets/character/leoncito/1.webp'), shut: require('../../../assets/character/leoncito/1-shut.webp'), cheer: require('../../../assets/character/leoncito/1-cheer.webp') },
    { rest: require('../../../assets/character/leoncito/2.webp'), shut: require('../../../assets/character/leoncito/2-shut.webp'), cheer: require('../../../assets/character/leoncito/2-cheer.webp') },
    { rest: require('../../../assets/character/leoncito/3.webp'), shut: require('../../../assets/character/leoncito/3-shut.webp'), cheer: require('../../../assets/character/leoncito/3-cheer.webp') },
    { rest: require('../../../assets/character/leoncito/4.webp'), shut: require('../../../assets/character/leoncito/4-shut.webp'), cheer: require('../../../assets/character/leoncito/4-cheer.webp') },
    { rest: require('../../../assets/character/leoncito/5.webp'), shut: require('../../../assets/character/leoncito/5-shut.webp'), cheer: require('../../../assets/character/leoncito/5-cheer.webp') },
  ],  gatito: [
    { rest: require('../../../assets/character/gatito/1.webp'), shut: require('../../../assets/character/gatito/1-shut.webp'), cheer: require('../../../assets/character/gatito/1-cheer.webp') },
    { rest: require('../../../assets/character/gatito/2.webp'), shut: require('../../../assets/character/gatito/2-shut.webp'), cheer: require('../../../assets/character/gatito/2-cheer.webp') },
    { rest: require('../../../assets/character/gatito/3.webp'), shut: require('../../../assets/character/gatito/3-shut.webp'), cheer: require('../../../assets/character/gatito/3-cheer.webp') },
    { rest: require('../../../assets/character/gatito/4.webp'), shut: require('../../../assets/character/gatito/4-shut.webp'), cheer: require('../../../assets/character/gatito/4-cheer.webp') },
    { rest: require('../../../assets/character/gatito/5.webp'), shut: require('../../../assets/character/gatito/5-shut.webp'), cheer: require('../../../assets/character/gatito/5-cheer.webp') },
  ],  toro: [
    { rest: require('../../../assets/character/toro/1.webp'), shut: require('../../../assets/character/toro/1-shut.webp'), cheer: require('../../../assets/character/toro/1-cheer.webp') },
    { rest: require('../../../assets/character/toro/2.webp'), shut: require('../../../assets/character/toro/2-shut.webp'), cheer: require('../../../assets/character/toro/2-cheer.webp') },
    { rest: require('../../../assets/character/toro/3.webp'), shut: require('../../../assets/character/toro/3-shut.webp'), cheer: require('../../../assets/character/toro/3-cheer.webp') },
    { rest: require('../../../assets/character/toro/4.webp'), shut: require('../../../assets/character/toro/4-shut.webp'), cheer: require('../../../assets/character/toro/4-cheer.webp') },
    { rest: require('../../../assets/character/toro/5.webp'), shut: require('../../../assets/character/toro/5-shut.webp'), cheer: require('../../../assets/character/toro/5-cheer.webp') },
  ],  pitbull: [
    { rest: require('../../../assets/character/pitbull/1.webp'), shut: require('../../../assets/character/pitbull/1-shut.webp'), cheer: require('../../../assets/character/pitbull/1-cheer.webp') },
    { rest: require('../../../assets/character/pitbull/2.webp'), shut: require('../../../assets/character/pitbull/2-shut.webp'), cheer: require('../../../assets/character/pitbull/2-cheer.webp') },
    { rest: require('../../../assets/character/pitbull/3.webp'), shut: require('../../../assets/character/pitbull/3-shut.webp'), cheer: require('../../../assets/character/pitbull/3-cheer.webp') },
    { rest: require('../../../assets/character/pitbull/4.webp'), shut: require('../../../assets/character/pitbull/4-shut.webp'), cheer: require('../../../assets/character/pitbull/4-cheer.webp') },
    { rest: require('../../../assets/character/pitbull/5.webp'), shut: require('../../../assets/character/pitbull/5-shut.webp'), cheer: require('../../../assets/character/pitbull/5-cheer.webp') },
  ],  doberman: [
    { rest: require('../../../assets/character/doberman/1.webp'), shut: require('../../../assets/character/doberman/1-shut.webp'), cheer: require('../../../assets/character/doberman/1-cheer.webp') },
    { rest: require('../../../assets/character/doberman/2.webp'), shut: require('../../../assets/character/doberman/2-shut.webp'), cheer: require('../../../assets/character/doberman/2-cheer.webp') },
    { rest: require('../../../assets/character/doberman/3.webp'), shut: require('../../../assets/character/doberman/3-shut.webp'), cheer: require('../../../assets/character/doberman/3-cheer.webp') },
    { rest: require('../../../assets/character/doberman/4.webp'), shut: require('../../../assets/character/doberman/4-shut.webp'), cheer: require('../../../assets/character/doberman/4-cheer.webp') },
    { rest: require('../../../assets/character/doberman/5.webp'), shut: require('../../../assets/character/doberman/5-shut.webp'), cheer: require('../../../assets/character/doberman/5-cheer.webp') },
  ],  pececito: [
    { rest: require('../../../assets/character/pececito/1.webp'), shut: require('../../../assets/character/pececito/1-shut.webp'), cheer: require('../../../assets/character/pececito/1-cheer.webp') },
    { rest: require('../../../assets/character/pececito/2.webp'), shut: require('../../../assets/character/pececito/2-shut.webp'), cheer: require('../../../assets/character/pececito/2-cheer.webp') },
    { rest: require('../../../assets/character/pececito/3.webp'), shut: require('../../../assets/character/pececito/3-shut.webp'), cheer: require('../../../assets/character/pececito/3-cheer.webp') },
    { rest: require('../../../assets/character/pececito/4.webp'), shut: require('../../../assets/character/pececito/4-shut.webp'), cheer: require('../../../assets/character/pececito/4-cheer.webp') },
    { rest: require('../../../assets/character/pececito/5.webp'), shut: require('../../../assets/character/pececito/5-shut.webp'), cheer: require('../../../assets/character/pececito/5-cheer.webp') },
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
