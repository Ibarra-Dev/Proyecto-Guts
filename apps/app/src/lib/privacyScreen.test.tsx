import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import { i18n } from '@lyftr/shared'
import * as features from './features'
import PrivacyScreen from '../../app/privacy'

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
)
jest.mock('expo-router', () => ({ router: { canGoBack: jest.fn(), back: jest.fn(), navigate: jest.fn() } }))

afterEach(async () => { await act(async () => { await i18n.changeLanguage('en') }) })

it('says in each language where the data is, under the name of this app', async () => {
  await render(<PrivacyScreen />)
  expect(screen.getByText(/^Forja runs on a home server/)).toBeTruthy()
  await act(async () => { await i18n.changeLanguage('es') })
  expect(screen.getByText(/^Forja corre en un servidor casero/)).toBeTruthy()
  expect(screen.queryByText(/lyftr/i)).toBeNull()
})

it('names the food service only while nutrition is on', async () => {
  const off = await render(<PrivacyScreen />)
  expect(screen.queryByText(/Open Food Facts|jsDelivr/)).toBeNull()
  await off.unmount()
  const flag = jest.replaceProperty(features, 'NUTRITION', true)
  await render(<PrivacyScreen />)
  expect(screen.getByText(/Open Food Facts/)).toBeTruthy()
  expect(screen.getByText(/jsDelivr/)).toBeTruthy()
  flag.restore()
})

it('goes back, or home when it was opened from a link', async () => {
  await render(<PrivacyScreen />)
  jest.mocked(router.canGoBack).mockReturnValue(true)
  await fireEvent.press(screen.getByRole('button', { name: 'Go back' }))
  expect(router.back).toHaveBeenCalled()
  jest.mocked(router.canGoBack).mockReturnValue(false)
  await fireEvent.press(screen.getByRole('button', { name: 'Go back' }))
  expect(router.navigate).toHaveBeenCalledWith('/')
})
