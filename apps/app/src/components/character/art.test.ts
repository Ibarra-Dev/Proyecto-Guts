import { POLLITO, STAGE_KEYS, stageIndex } from './art'

it('has a name for every picture', () => {
  expect(STAGE_KEYS).toHaveLength(POLLITO.length)
})

it('keeps any stage a server sends inside the list', () => {
  expect([1, 3, 5].map(stageIndex)).toEqual([0, 2, 4])
  expect([0, -2, NaN, 9].map(stageIndex)).toEqual([0, 0, 0, 4])
})
