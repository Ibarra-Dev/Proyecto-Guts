import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import type { FriendPerson, Friends } from '@lyftr/shared'
import FriendsScreen from '../../../app/friends/index'
import CompareScreen from '../../../app/friends/[id]'
import { client, useSettingsStore } from '../../lib/lyftr'
import { FriendsCard } from './FriendsCard'
import { ShareProgramSheet } from './ShareProgramSheet'
import { codeLabel } from './useFriends'

let mockInfo: { friends?: boolean } = { friends: true }
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'))
jest.mock('expo-router', () => ({
  router: { canGoBack: jest.fn(() => true), back: jest.fn(), push: jest.fn(), navigate: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => ({ id: '7' }),
  useFocusEffect: (fn: () => void) => jest.requireActual<typeof import('react')>('react').useEffect(fn, [fn]),
}))
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: jest.requireActual('react-native').View,
}))
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'))
jest.mock('../../lib/lyftr', () => {
  const actual = jest.requireActual('../../lib/lyftr')
  return {
    ...actual,
    useServerInfo: () => mockInfo,
    client: { ...actual.client, friendAPI: { list: jest.fn(), accept: jest.fn(), remove: jest.fn(), compare: jest.fn(), shareProgram: jest.fn(), saveProgram: jest.fn(), dismissProgram: jest.fn() } },
  }
})

const api = client.friendAPI as jest.Mocked<typeof client.friendAPI>
const person = (p: Partial<FriendPerson>): FriendPerson => ({ id: 0, name: '', animal: 'pollito', level: 1, stage: 0, xp: 0, week_streak: 0, week_days: 0, days: 0, sets: 0, volume: 0, ...p })
const list = (f: Partial<Friends> = {}): Friends => ({ code: 'ABCDEFGH', me: person({ name: 'Ana', xp: 50 }), friends: [], incoming: [], outgoing: [], programs: [], ...f })
const beto = person({ id: 7, name: 'Beto', xp: 90, level: 2 })
const settle = () => act(async () => {})

beforeEach(() => {
  jest.clearAllMocks()
  mockInfo = { friends: true }
  useSettingsStore.setState({ loaded: true, loadFailed: false, fetch: jest.fn().mockResolvedValue(undefined) })
  api.list.mockResolvedValue(list())
})

it('writes a code in two halves', () => {
  expect(codeLabel('ABCDEFGH')).toBe('ABCD-EFGH')
})

it('is not offered, nor asked for, by a server without friends', async () => {
  mockInfo = {}
  await render(<FriendsCard />)
  await settle()
  expect(screen.queryByTestId('home-friends-line')).toBeNull()
  expect(api.list).not.toHaveBeenCalled()
})

it('says on Home that a request is waiting', async () => {
  api.list.mockResolvedValue(list({ friends: [beto], incoming: [{ id: 3, name: 'Caro' }] }))
  await render(<FriendsCard />)
  await settle()
  expect(screen.getByTestId('home-friends-line')).toHaveTextContent('1 request to answer')
})

it('accepts a request and ranks by XP, a friend with no name included', async () => {
  const after = list({ friends: [{ ...beto, name: '' }] })
  api.list.mockResolvedValueOnce(list({ incoming: [{ id: 7, name: '' }] })).mockResolvedValue(after)
  api.accept.mockResolvedValue(after)
  await render(<FriendsScreen />)
  await settle()
  await fireEvent.press(screen.getByRole('button', { name: 'Accept No name' }))
  await settle()
  expect(api.accept).toHaveBeenCalledWith(7)
  await fireEvent.press(screen.getByTestId('friend-row'))
  expect(router.push).toHaveBeenCalledWith('/friends/7')
  expect(screen.getAllByText(/ XP$/).map((n) => n.props.children)).toEqual(['90 XP', '50 XP'])
})

it('says a refusal on its card and reads the list again', async () => {
  api.list.mockResolvedValue(list({ incoming: [{ id: 7, name: 'Beto' }] }))
  api.remove.mockRejectedValue(new Error('x'))
  await render(<FriendsScreen />)
  await settle()
  await fireEvent.press(screen.getByRole('button', { name: 'Decline Beto' }))
  await settle()
  expect(screen.getByText("Can't reach the server right now.")).toBeTruthy()
  expect(api.list).toHaveBeenCalledTimes(2)
})

it('offers a retry when the list cannot be read, or is not one', async () => {
  api.list.mockResolvedValueOnce({} as Friends)
  await render(<FriendsScreen />)
  await settle()
  expect(screen.getByText("Couldn't load your friends")).toBeTruthy()
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }))
  await settle()
  expect(screen.getByText('No friends yet')).toBeTruthy()
})

it('compares two people side by side', async () => {
  api.compare.mockResolvedValue({
    me: person({ name: 'Ana', sets: 1200 }), friend: beto,
    records: [{ exercise_id: 1, name: 'Bench', mine: { weight: 100, reps: 5 }, theirs: { weight: 120, reps: 3 } }],
  })
  await render(<CompareScreen />)
  await settle()
  expect(screen.getByLabelText('Sets: you 1,200, Beto 0')).toBeTruthy()
  expect(screen.getByLabelText('Bench: you 100 lb × 5, Beto 120 lb × 3')).toBeTruthy()
})

it('sends a program once to each friend', async () => {
  api.list.mockResolvedValue(list({ friends: [beto] }))
  api.shareProgram.mockResolvedValue({} as never)
  await render(<ShareProgramSheet programId={4} open onClose={jest.fn()} />)
  await settle()
  await fireEvent.press(screen.getByRole('button', { name: 'Send to Beto' }))
  await settle()
  expect(api.shareProgram).toHaveBeenCalledWith(4, 7)
  expect(screen.getByRole('button', { name: 'Sent' })).toBeDisabled()
})
