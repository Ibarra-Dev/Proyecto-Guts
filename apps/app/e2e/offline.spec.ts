import type { Route } from '@playwright/test'
import { test, expect } from './fixtures'
import { API_BASE as API } from './config'
import { cleanupSeed, trainedBefore } from './seedHelpers'

// The app opened with no signal: its own files come from the service worker, the person's data from
// the copies kept on the phone. Every other spec blocks service workers (playwright.config.ts).
test.use({ serviceWorkers: 'allow', actionTimeout: 15_000 })

const NAME = 'E2E Offline Plan'

test('opens with no signal, still signed in, trains from a routine and uploads when it returns', { tag: '@mobile' }, async ({ page, context, request, workerAuth }) => {
  test.setTimeout(90_000)
  const headers = { Authorization: `Bearer ${workerAuth.token}` }
  await trainedBefore(request, workerAuth.token)
  const exercise = (await (await request.get(`${API}/exercises?limit=1`, { headers })).json()).data[0]
  const made = await request.post(`${API}/programs`, {
    headers,
    data: { name: NAME, days: [{ name: 'Day A', order_index: 0, exercises: [{ exercise_id: exercise.id, order_index: 0, sets: [{ set_number: 1, target_reps: 8, target_weight: 100 }] }] }] },
  })
  expect(made.ok(), await made.text()).toBe(true)
  const mine = (w: { name: string }) => w.name.startsWith(NAME)
  const saved = async () => ((await (await request.get(`${API}/workouts?limit=50`, { headers })).json()).data ?? []).filter(mine)

  try {
    await page.goto('/')
    // The files, then the data of tabs that were never opened.
    await expect(page.getByTestId('saving-notice')).toHaveText('Saved. It now opens without internet.', { timeout: 60_000 })
    await expect(page.getByTestId('offline-notice')).toHaveCount(0)

    await context.setOffline(true)
    await page.goto('/')
    await expect(page.getByTestId('offline-notice')).toBeVisible()
    await expect(page.getByRole('navigation').first()).toBeVisible()
    expect(page.url()).not.toMatch(/\/(login|welcome)$/)

    // A search nobody made with signal.
    await page.goto('/workouts/exercises')
    await page.getByRole('textbox').first().fill(exercise.name)
    await expect(page.getByText(exercise.name, { exact: true }).locator('visible=true').first()).toBeVisible()

    // The routine, on a tab first opened now.
    await page.goto('/programs')
    await page.getByRole('button', { name: `Start ${NAME}` }).click()
    await page.waitForURL('**/workouts/active')
    await page.getByRole('button', { name: /^Complete set 1/ }).click()
    await page.getByRole('button', { name: 'Finish', exact: true }).first().click()
    await page.getByRole('dialog', { name: 'Finish workout?' }).getByRole('button', { name: 'Finish', exact: true }).click()
    await expect(page.getByTestId('workout-status-pending')).toBeVisible({ timeout: 20_000 })

    await context.setOffline(false)
    await expect.poll(async () => (await saved()).length, { timeout: 30_000 }).toBe(1)
    await expect(page.getByTestId('offline-notice')).toHaveCount(0, { timeout: 30_000 })
  } finally {
    await context.setOffline(false)
    await cleanupSeed(request, workerAuth.token, `${API}/workouts?limit=100`, `${API}/workouts`, mine)
    await cleanupSeed(request, workerAuth.token, `${API}/programs?limit=100`, `${API}/programs`, mine)
  }
})

test('the app counts as saved once its code is, whatever becomes of the pictures', async ({ page, context }) => {
  // The server never answers for a picture: an install that waited for one would never end.
  await context.route(/\.(png|webp|svg|ttf)$/, () => {})
  await page.goto('/')
  await expect(page.getByTestId('saving-notice')).toHaveText('Saved. It now opens without internet.', { timeout: 30_000 })
  await context.unrouteAll({ behavior: 'ignoreErrors' })
  await context.setOffline(true)
  await page.goto('/')
  await expect(page.getByTestId('offline-notice')).toBeVisible()
  await expect(page.getByRole('navigation').first()).toBeVisible()
})

for (const [what, answer] of [
  ['takes connections and never answers', () => {}],
  ['answers with a page of its own', (route: Route) => route.fulfill({ status: 403, contentType: 'text/html', body: 'Blocked' })],
] as const) {
  test(`opens on a wifi that ${what}`, async ({ page, context }) => {
    await page.goto('/')
    await expect(page.getByTestId('saving-notice')).toHaveText('Saved. It now opens without internet.', { timeout: 60_000 })
    // The API goes silent both ways: what a wifi does to it is not the app's page.
    await context.route((url) => url.pathname.startsWith('/api/'), () => {})
    await context.route((url) => url.pathname === '/', answer)
    await page.goto('/')
    await expect(page.getByTestId('offline-notice')).toBeVisible()
    await expect(page.getByRole('navigation').first()).toBeVisible()
  })
}

test('signing out leaves none of the kept answers behind', async ({ page }) => {
  await page.goto('/weight')
  const kept = () => page.evaluate(async () => (await caches.has('forja-reads')) ? (await (await caches.open('forja-reads')).keys()).length : 0)
  await expect.poll(kept).toBeGreaterThan(0)
  await page.goto('/settings')
  await page.getByRole('button', { name: 'Sign out' }).locator('visible=true').first().click()
  const confirm = page.getByRole('dialog').getByRole('button', { name: 'Sign out' })
  if (await confirm.isVisible({ timeout: 2000 }).catch(() => false)) await confirm.click()
  await expect(page.getByRole('link', { name: 'I already have an account' })).toBeVisible()
  await expect.poll(kept).toBe(0)
})
