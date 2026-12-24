import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { API_BASE } from './config'
import { finishOnboarding, registerFreshUser, signInAs, type FreshUser } from './onboardingHelpers'

// An account of its own: the analysis reads every weigh-in and measurement there is.
test.use({ storageState: { cookies: [], origins: [] } })

const auth = (u: FreshUser) => ({ Authorization: `Bearer ${u.token}` })
const day = (ago: number) => {
  const d = new Date()
  d.setDate(d.getDate() - ago)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

async function post(request: APIRequestContext, user: FreshUser, path: string, data: object) {
  const res = await request.post(`${API_BASE}${path}`, { headers: auth(user), data })
  if (!res.ok()) throw new Error(`${path} answered ${res.status()}: ${await res.text()}`)
}

const noSideways = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)

test('height and a tape turn the weight log into an analysis @mobile', async ({ page, request }) => {
  const user = await registerFreshUser(request, 'body')
  await finishOnboarding(request, user.token)
  const put = await request.put(`${API_BASE}/settings`, { headers: auth(user), data: { weight_unit: 'kg' } })
  expect(put.ok()).toBe(true)
  // 80 kg five weeks ago, gaining 0.4% a week.
  for (let ago = 35; ago >= 0; ago -= 5) {
    await post(request, user, '/weight', { weight: (80 + 0.32 * ((35 - ago) / 7)) * 2.20462, logged_on: day(ago), logged_at: `${day(ago)}T12:00:00Z` })
  }
  await post(request, user, '/body/measurements', { waist_cm: 82, neck_cm: 38, logged_on: day(35), logged_at: `${day(35)}T12:00:00Z` })
  await signInAs(page, user)

  await page.goto('/weight')
  await page.getByRole('button', { name: 'Add my details' }).click()
  await expect(page).toHaveURL(/\/weight\/profile$/)
  await page.getByRole('button', { name: 'Bulk', exact: true }).click()
  await page.locator('input[type="date"]').fill(day(40))
  const save = page.getByRole('button', { name: 'Save my details' })
  await expect(save).toBeDisabled()
  await page.getByLabel('Age').fill('17')
  await expect(page.getByText(/for adults 18 and over/)).toBeVisible()
  await page.getByLabel('Age').fill('25')
  await page.getByLabel('Height').fill('178')
  await save.click()

  await expect(page).toHaveURL(/\/weight$/)
  await expect(page.getByText('Your bulk is going well')).toBeVisible()
  await expect(page.getByLabel(/^Maintain: 2,\d{3} kcal$/)).toBeVisible()
  await noSideways(page)

  // Six centimetres of waist on two kilos: that is fat.
  await page.getByRole('button', { name: 'Add measurements' }).click()
  await page.getByRole('textbox', { name: 'Waist' }).fill('8')
  await expect(page.getByRole('button', { name: 'Save measurements' })).toBeDisabled()
  await page.getByRole('textbox', { name: 'Waist' }).fill('88')
  await page.getByRole('button', { name: 'Save measurements' }).click()
  await expect(page).toHaveURL(/\/weight$/)
  await expect(page.getByText("You're probably gaining more fat than muscle")).toBeVisible()

  await page.getByRole('button', { name: 'See analysis' }).click()
  await expect(page.getByLabel('Waist: +6 cm')).toBeVisible()
  await expect(page.getByTestId('body-fat').locator('visible=true')).toHaveText(/^\d\d%$/)
  await noSideways(page)

  // Correct it: the verdict follows.
  await page.getByRole('link', { name: /Waist 88 cm/ }).click()
  await page.getByRole('textbox', { name: 'Waist' }).fill('82.5')
  await page.getByRole('button', { name: 'Save measurements' }).click()
  await expect(page.getByText('Your bulk is going well').locator('visible=true')).toBeVisible()
  await page.getByRole('link', { name: /Waist 82.5 cm/ }).click()
  await page.getByRole('button', { name: 'Delete measurements' }).click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  // Back on the analysis first: leaving mid-delete would race its own way back.
  await expect(page.getByRole('heading', { name: 'Body analysis' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Waist 82.5 cm/ })).toHaveCount(0)

  // The target calculator starts from the same figures.
  await page.goto('/settings/calculator')
  await expect(page.getByLabel('Height')).toHaveValue('178')
  await expect(page.getByLabel('Age')).toHaveValue('25')
})
