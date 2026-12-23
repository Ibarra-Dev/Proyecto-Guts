import { fireEvent, render, screen } from '@testing-library/react-native'
import { addDays, dateToDay, type ProgressStats } from '@lyftr/shared'
import Progress from '../../../app/(tabs)/progress'
import { client, useSettingsStore } from '../../lib/lyftr'

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
)
jest.mock('expo-router', () => ({ router: { navigate: jest.fn() }, useFocusEffect: jest.fn() }))
jest.mock('react-native-body-highlighter', () => ({ __esModule: true, default: () => null }))
jest.mock('../workouts/SessionPill', () => ({ useSessionPillInset: () => 0 }))

const today = dateToDay(new Date())
const session = (id: number, day: string, exercises: ProgressStats['sessions'][number]['exercises']) =>
  ({ id, name: `Workout ${id}`, started_at: `${day}T18:00:00Z`, day, duration_seconds: 2700, exercises })
const answer = (sessions: ProgressStats['sessions']) =>
  jest.spyOn(client.statsAPI, 'progress').mockResolvedValue({ sessions, exercises: [{ id: 1, name: 'Bench Press', muscle_group: 'chest', tracking_type: 'weight_reps' }] })

beforeEach(() => {
  useSettingsStore.setState((s) => ({ settings: { ...s.settings, weight_unit: 'lbs' }, loaded: true, loadFailed: false, fetch: async () => {} }) as never)
})
afterEach(() => jest.restoreAllMocks())

it('reads well with a single workout', async () => {
  answer([session(1, today, [{ exercise_id: 1, sets: 3, volume_lbs: 1500 }])])
  await render(<Progress />)
  expect(await screen.findByTestId('progress-total')).toHaveTextContent('1,500')
  expect(screen.getByText('3 sets · 100%')).toBeTruthy()
  expect(screen.getByText('22 sets to Bronze')).toBeTruthy()
  expect(screen.getByText('Your first workout')).toBeTruthy()
  // Nothing came before it, so there is nothing to compare with.
  expect(screen.queryByText(/period before/)).toBeNull()
})

it('names a record, and an older workout only once its period is chosen', async () => {
  answer([
    session(1, addDays(today, -200), [{ exercise_id: 1, sets: 3, volume_lbs: 1500 }]),
    session(2, today, [{ exercise_id: 1, sets: 1, volume_lbs: 550, record: { before_lbs: 100, best_lbs: 110 } }]),
  ])
  await render(<Progress />)
  expect(await screen.findByText('Bench Press: 100 → 110 lb')).toBeTruthy()
  expect(screen.queryByText('Workout 1')).toBeNull()
  await fireEvent.press(screen.getByText('All'))
  expect(screen.getByText('Workout 1')).toBeTruthy()
  expect(screen.getByTestId('progress-total')).toHaveTextContent('2,050')
})

it('invites a first workout when there is none, and says so when the read fails', async () => {
  answer([])
  const { unmount } = await render(<Progress />)
  expect(await screen.findByText('Your progress starts here')).toBeTruthy()
  await unmount()
  jest.spyOn(client.statsAPI, 'progress').mockRejectedValue(new Error('down'))
  await render(<Progress />)
  expect(await screen.findByText("Couldn't load your progress")).toBeTruthy()
})
