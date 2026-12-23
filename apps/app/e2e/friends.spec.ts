import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { API_BASE } from './config'
import { finishOnboarding, registerFreshUser, signInAs, type FreshUser } from './onboardingHelpers'

// Two accounts of its own: what one does has to show up in the other.
test.use({ storageState: { cookies: [], origins: [] } })

const auth = (u: FreshUser) => ({ Authorization: `Bearer ${u.token}` })

async function account(request: APIRequestContext, name: string): Promise<FreshUser> {
  const user = await registerFreshUser(request, 'friend')
  await finishOnboarding(request, user.token)
  const res = await request.put(`${API_BASE}/settings`, { headers: auth(user), data: { display_name: name } })
  if (!res.ok()) throw new Error(`could not name the account (${res.status()}): ${await res.text()}`)
  return user
}

async function catalogExercise(request: APIRequestContext, user: FreshUser): Promise<{ id: number; name: string }> {
  const body = await (await request.get(`${API_BASE}/exercises?limit=50`, { headers: auth(user) })).json()
  return body.data.find((e: { tracking_type?: string }) => (e.tracking_type ?? 'weight_reps') === 'weight_reps')
}

async function lift(request: APIRequestContext, user: FreshUser, exercise_id: number, weight: number) {
  const res = await request.post(`${API_BASE}/workouts`, {
    headers: auth(user),
    data: { name: 'Lift', duration: 1800, started_at: new Date(Date.now() - 86400000).toISOString(), exercises: [{ exercise_id, sets: [{ reps: 5, weight }] }] },
  })
  if (!res.ok()) throw new Error(`could not log the workout (${res.status()}): ${await res.text()}`)
}

const noSideways = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)

test('two people become friends, compare and share a program @mobile', async ({ page, browser, request }) => {
  test.setTimeout(120_000)
  const ana = await account(request, 'Ana')
  const beto = await account(request, 'Beto')
  const exercise = await catalogExercise(request, ana)
  await lift(request, ana, exercise.id, 200)
  await lift(request, beto, exercise.id, 150)
  const made = await request.post(`${API_BASE}/programs`, {
    headers: auth(ana),
    data: { name: 'Ana Strength', notes: 'my private note', days: [{ name: 'Lower', exercises: [{ exercise_id: exercise.id, sets: [{ reps: 5, weight: 185 }] }] }] },
  })
  expect(made.ok()).toBe(true)
  const program = (await made.json()).data

  const other = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: page.viewportSize(), locale: 'en-US', serviceWorkers: 'block' })
  try {
    const betoPage = await other.newPage()
    await signInAs(betoPage, beto)
    await betoPage.goto('/friends/add')
    const code = (await betoPage.getByTestId('friend-code').textContent()) ?? ''
    expect(code).toMatch(/^[2-9A-Z]{4}-[2-9A-Z]{4}$/)

    await signInAs(page, ana)
    await page.goto('/friends')
    await expect(page.getByText('No friends yet')).toBeVisible()
    await page.getByRole('link', { name: 'Add a friend' }).click()
    await page.getByLabel("Your friend's code").fill(code.toLowerCase())
    await page.getByRole('button', { name: 'Send request' }).click()
    await expect(page.getByText('Waiting for an answer')).toBeVisible()

    await betoPage.goto('/')
    await expect(betoPage.getByTestId('home-friends-line').locator('visible=true')).toHaveText('1 request to answer')
    await betoPage.goto('/friends')
    await betoPage.getByRole('button', { name: 'Accept Ana' }).click()
    await betoPage.getByRole('link', { name: 'Compare with Ana' }).click()
    await expect(betoPage.getByText('You and Ana')).toBeVisible()
    await expect(betoPage.getByLabel(`${exercise.name}: you 150 lb × 5, Ana 200 lb × 5`)).toBeVisible()
    await noSideways(betoPage)

    await page.goto(`/programs/${program.id}`)
    await page.getByRole('button', { name: 'Share with a friend' }).click()
    await page.getByRole('button', { name: 'Send to Beto' }).click()
    await expect(page.getByRole('button', { name: 'Sent', exact: true })).toBeVisible()

    await betoPage.goto('/friends')
    await expect(betoPage.getByText('From Ana')).toBeVisible()
    await noSideways(betoPage)
    await betoPage.getByRole('button', { name: 'Save Ana Strength' }).click()
    await expect(betoPage).toHaveURL(/\/programs\/\d+$/)
    await expect(betoPage.getByText('Ana Strength').locator('visible=true').first()).toBeVisible()
    await expect(betoPage.getByText('my private note')).toHaveCount(0)

    // Either side ends it for both.
    await page.goto('/friends')
    await page.getByRole('link', { name: 'Compare with Beto' }).click()
    await page.getByRole('button', { name: 'Remove friend' }).click()
    await page.getByRole('button', { name: 'Remove', exact: true }).click()
    await expect(page.getByText('No friends yet')).toBeVisible()
    await betoPage.goto('/friends')
    await expect(betoPage.getByText('No friends yet')).toBeVisible()
  } finally {
    await other.close()
  }
})
