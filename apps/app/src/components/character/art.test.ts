import { ANIMALS, animalOf, ART, FORMS, stageIndex } from './art'

it('has every form of every animal', () => {
  for (const a of ANIMALS) expect(ART[a]).toHaveLength(FORMS)
})

it('keeps any stage a server sends inside the list', () => {
  expect([1, 3, 5].map(stageIndex)).toEqual([0, 2, 4])
  expect([0, -2, NaN, 9].map(stageIndex)).toEqual([0, 0, 0, 4])
})

it('shows the first animal for one it does not know', () => {
  expect(animalOf('lobito')).toBe('lobito')
  expect(animalOf('dragon')).toBe('pollito')
  expect(animalOf(undefined)).toBe('pollito')
})
