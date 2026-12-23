import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { EvolutionScene } from './EvolutionScene'
import { EVOLVED_MS } from '../../theme/characterMotion'

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'))
jest.mock('expo-router', () => ({ useFocusEffect: (run: () => void) => jest.requireActual<typeof import('react')>('react').useEffect(run, [run]) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
let mockReduced = false
jest.mock('react-native-reanimated', () => ({ ...jest.requireActual('react-native-reanimated/mock'), useReducedMotion: () => mockReduced }))

beforeEach(() => { jest.useFakeTimers(); mockReduced = false })
afterEach(() => jest.useRealTimers())

const pass = (ms: number) => act(async () => { jest.advanceTimersByTime(ms) })

describe('EvolutionScene', () => {
  it('names the new form only at the end, and closes from there', async () => {
    const onDone = jest.fn()
    await render(<EvolutionScene animal="pollito" from={1} to={2} onDone={onDone} />)
    await pass(EVOLVED_MS - 100)
    expect(screen.queryByText('Athlete')).toBeNull()
    await pass(200)
    expect(screen.getByText('Athlete')).toBeTruthy()
    await fireEvent.press(screen.getByText('Continue'))
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it('goes straight to the end on a tap', async () => {
    const onDone = jest.fn()
    await render(<EvolutionScene animal="pollito" from={0} to={1} onDone={onDone} />)
    await fireEvent.press(screen.getByTestId('evolution'))
    expect(screen.getByText('Continue')).toBeTruthy()
    expect(onDone).not.toHaveBeenCalled()
  })

  it('gets there under reduced motion too', async () => {
    mockReduced = true
    await render(<EvolutionScene animal="pollito" from={3} to={4} onDone={jest.fn()} />)
    await pass(1000)
    expect(screen.getByText('Legend')).toBeTruthy()
  })
})
