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

test("agent side panel: the agent asks before it acts", async ({ page }) => {
  await page.goto("/recipes/agent-side-panel")
  // The page also prints the recipe's source, so look only inside the panel.
  const panel = page.locator("[data-slot=agent-panel]")
  const send = panel.getByRole("button", { name: "Send message" })
  const ask = (text: string) =>
    // Typing only counts once the page is interactive, and sending once the last reply is done.
    expect(async () => {
      await panel.getByRole("textbox").fill("")
      await panel.getByRole("textbox").fill(text)
      await expect(send).toBeEnabled({ timeout: 500 })
      await send.click()
    }).toPass()

  await ask("Which orders are overdue?")
  await expect(panel.getByRole("button", { name: /find_overdue_orders\s*Done/ })).toBeVisible()
  await ask("Yes, open a claim")
  await panel.getByRole("button", { name: "Approve", exact: true }).click()
  await expect(panel.getByRole("button", { name: /open_claim\s*Done/ })).toBeVisible()
  await expect(panel.getByText(/Claims are open for all three orders/)).toBeVisible()
})
