import { expect, test } from "@playwright/test"

/** What people and agents do with JDS, as opposed to how it looks (see visual.spec.ts). */

test("agent inbox: a run can be approved on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/recipes/agent-inbox")
  await page.getByRole("button", { name: /Refund order #4821/ }).click()
  await page.getByRole("button", { name: "Refund", exact: true }).click()
  await expect(page.getByText("Approved")).toBeVisible()
  await page.getByRole("button", { name: "Inbox", exact: true }).click()
  await expect(page.getByRole("button", { name: /Archive 214 old invoices/ })).toBeVisible()
})

test("tool call: shows when it needs approval", async ({ page }) => {
  await page.goto("/docs/components/tool-call")
  await expect(page.getByRole("button", { name: /email\.send\s*Needs approval/ })).toBeVisible()
})

test("voice orb studio: every slider is one named control", async ({ page }) => {
  await page.goto("/studio/voice-orb")
  await expect(page.getByRole("slider", { name: "Size" })).toHaveCount(1)
  for (const slider of await page.getByRole("slider").all()) await expect(slider).toHaveAccessibleName(/\S/)
})
