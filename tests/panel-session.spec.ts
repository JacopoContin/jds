import { expect, test } from "@playwright/test"
import type { UIMessage } from "ai"

import { resumePoint, toPanelMessages } from "@/recipes/agent-side-panel-ai-sdk/use-ai-sdk-panel"

/** How the AI SDK's messages reach the side panel. No browser needed. */

const ask: UIMessage = { id: "u", role: "user", parts: [{ type: "text", text: "Refund it" }] }
const reply = (...parts: object[]) => ({ id: "a", role: "assistant", parts }) as UIMessage
const refund = (state: string, more: object = {}) => ({
  type: "tool-refund_order",
  toolCallId: "t1",
  state,
  input: { orderId: "4817" },
  ...more,
})
const toolOf = (messages: UIMessage[], active = false) =>
  toPanelMessages(messages, active)
    .flatMap((m) => m.parts ?? [])
    .find((p) => p.type === "tool")

test("a tool that needs a person asks for approval", () => {
  const tool = toolOf([ask, reply(refund("approval-requested", { approval: { id: "p" } }))])
  expect(tool).toMatchObject({ state: "approval-requested", approval: { id: "p", decision: "pending" } })
})

test("an approval your server decides is not asked again", () => {
  const tool = toolOf([ask, reply(refund("approval-requested", { approval: { id: "p", isAutomatic: true } }))])
  expect(tool?.approval).toBeUndefined()
})

test("an approval left behind can no longer be answered", () => {
  const tool = toolOf([ask, reply(refund("approval-requested", { approval: { id: "p" } })), { ...ask, id: "u2" }])
  expect(tool?.state).toBe("output-denied")
  expect(tool?.approval).toBeUndefined()
})

test("a tool cut off by Stop doesn't keep spinning", () => {
  const messages = [ask, reply(refund("input-available"))]
  expect(toolOf(messages, true)?.state).toBe("input-available")
  expect(toolOf(messages, false)?.state).toBe("output-error")
})

test("retrying keeps finished tool calls, so nothing runs twice", () => {
  const done = refund("output-available", { output: { refunded: 68.9 }, approval: { id: "p", approved: true } })
  expect(resumePoint(reply(done, { type: "text", text: "Refund se" }))?.parts).toEqual([done])
  expect(resumePoint(reply({ type: "text", text: "Hel" }))).toBeUndefined()
  expect(resumePoint(ask)).toBeUndefined()
})
