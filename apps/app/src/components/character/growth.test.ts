import { growthSince, readSeen, seenKey, writeSeen } from './growth'
import { storage } from '../../lib/storage'

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'))

describe('growthSince', () => {
  it('celebrates nothing the first time', () => expect(growthSince(null, { level: 9, stage: 3 })).toBe('none'))
  it('tells a level from a new form', () => {
    expect(growthSince({ level: 4, stage: 2 }, { level: 5, stage: 2 })).toBe('level')
    expect(growthSince({ level: 7, stage: 2 }, { level: 8, stage: 3 })).toBe('stage')
  })
  it('is quiet when nothing grew, or a deleted workout took a level back', () => {
    expect(growthSince({ level: 5, stage: 2 }, { level: 5, stage: 2 })).toBe('none')
    expect(growthSince({ level: 8, stage: 3 }, { level: 7, stage: 2 })).toBe('none')
  })
})

describe('what was seen', () => {
  it('is kept per account', async () => {
    await writeSeen(1, { level: 5, stage: 2 })
    expect(await readSeen(1)).toEqual({ level: 5, stage: 2 })
    expect(await readSeen(2)).toBeNull()
  })
  it('reads broken storage as nothing seen', async () => {
    await storage.set(seenKey(3), '{oops')
    expect(await readSeen(3)).toBeNull()
  })
})
