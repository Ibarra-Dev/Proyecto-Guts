import { test, expect } from './fixtures'
import { API_BASE } from './config'

// A drop set is logged from a set's ⋮, belongs to that set, and is still there when it is read back.
test('a drop set is logged from the set menu, saved, shown and edited', { tag: '@mobile' }, async ({ page, request, workerAuth }) => {
  const name = `Drop set ${Date.now()}`
  await page.goto('/workouts/new')
  await page.getByPlaceholder(/push day/i).fill(name)
  await page.getByRole('button', { name: /add exercise/i }).first().click()
  // The list re-sorts when the server's matches arrive; a tap before that can land on a moved row.
  const matches = page.waitForResponse((r) => r.url().includes('/exercises?') && /bench/i.test(r.url()))
  await page.getByPlaceholder(/search exercises/i).fill('bench press')
  await matches
  await page.getByRole('button', { name: /^(?!Create a custom exercise).*bench press/i }).first().click()

  await page.getByLabel('Set reps').fill('12')
  await page.getByLabel('Set weight').fill('100')
  for (const [n, reps, weight] of [[1, '10', '80'], [2, '8', '60']] as const) {
    await page.getByRole('button', { name: /^Set 1 options,/ }).click()
    await page.getByRole('button', { name: 'Add drop set' }).click()
    await page.getByLabel(`Drop ${n} reps, set 1`).fill(reps)
    await page.getByLabel(`Drop ${n} weight, set 1`).fill(weight)
  }
  const saved = page.waitForResponse((r) => new URL(r.url()).pathname.endsWith('/workouts') && r.request().method() === 'POST')
  await page.getByRole('button', { name: 'Save Workout' }).click()
  const id = (await (await saved).json()).data.id

  await page.goto(`/workouts/${id}`)
  await expect(page.getByText('100 lb × 12 → 80 lb × 10 → 60 lb × 8')).toBeVisible()
  await expect(page.getByText('2,480').first()).toBeVisible()

  await page.goto(`/workouts/${id}/edit`)
  await expect(page.getByLabel('Drop 2 weight, set 1')).toHaveValue('60')
  await page.getByRole('button', { name: 'Remove drop 1, set 1' }).click()
  const updated = page.waitForResponse((r) => new URL(r.url()).pathname.endsWith(`/workouts/${id}`) && r.request().method() === 'PUT')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await updated

  const res = await request.get(`${API_BASE}/workouts/${id}`, { headers: { Authorization: `Bearer ${workerAuth.token}` } })
  const sets = (await res.json()).data.exercises[0].sets
  expect(sets).toHaveLength(1)
  expect(sets[0]).toMatchObject({ reps: 12, weight: 100, drops: [{ reps: 8, weight: 60 }] })
})
