import { fireEvent, render, screen } from '@testing-library/react-native'
import { AnimalSheet } from './AnimalSheet'

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'))
jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'))

it('offers every animal and answers only when another is chosen', async () => {
  const onSelect = jest.fn()
  const onClose = jest.fn()
  await render(<AnimalSheet open value="pollito" onSelect={onSelect} onClose={onClose} />)
  await fireEvent.press(screen.getByTestId('animal-pollito'))
  expect(onSelect).not.toHaveBeenCalled()
  await fireEvent.press(screen.getByTestId('animal-lobito'))
  expect(onSelect).toHaveBeenCalledWith('lobito')
  expect(onClose).toHaveBeenCalledTimes(2)
})
