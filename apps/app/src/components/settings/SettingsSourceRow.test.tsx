import { Linking } from 'react-native'
import { fireEvent, render, screen } from '@testing-library/react-native'
import { useSettingsStore } from '../../lib/lyftr'
import SettingsScreen from '../../../app/(tabs)/settings/index'

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), navigate: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => false },
}))
jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
)
jest.mock('react-native-safe-area-context', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native')
  return { useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }), SafeAreaView: View }
})

// The licence asks that everyone using this version can get its source.
it('Settings links to the source of this version', async () => {
  useSettingsStore.setState({ loaded: true, loadFailed: false, fetch: jest.fn().mockResolvedValue(undefined) })
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
  await render(<SettingsScreen />)
  await fireEvent.press(screen.getByText('Source code'))
  expect(open).toHaveBeenCalledWith('https://github.com/Ibarra-Dev/Proyecto-Guts')
})
