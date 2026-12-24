import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  tool,
  toUIMessageStream,
  type UIMessage,
} from "ai"
import { z } from "zod"

export const maxDuration = 60

/** Sample data. Replace the two tools with your own. */
const orders = [
  { id: "4817", customer: "Maria Rossi", daysLate: 9, total: 68.9 },
  { id: "4802", customer: "Ken Adams", daysLate: 12, total: 124 },
  { id: "4795", customer: "Lea Martin", daysLate: 15, total: 41.5 },
]

const tools = {
  find_overdue_orders: tool({
    description: "List orders that are past their delivery date.",
    inputSchema: z.object({ minDaysLate: z.number().describe("Only orders at least this many days late") }),
    execute: async ({ minDaysLate }) => orders.filter((o) => o.daysLate >= minDaysLate),
  }),
  refund_order: tool({
    description: "Refund an order in full to the original card.",
    inputSchema: z.object({ orderId: z.string() }),
    // Pass toolCallId to your payment provider as the idempotency key: a retry must not refund twice.
    execute: async ({ orderId }, { toolCallId }) => {
      const order = orders.find((o) => o.id === orderId)
      if (!order) throw new Error(`No order ${orderId}`)
      return { refunded: order.total, reference: toolCallId }
    },
  }),
}

/**
 * Streams the agent's replies. Before you ship: check who is signed in here, or anyone can
 * run your tools and spend your tokens.
 */
export async function POST(req: Request) {
  const { AGENT_MODEL, TOOL_APPROVAL_SECRET } = process.env
  if (!AGENT_MODEL || !TOOL_APPROVAL_SECRET) {
    console.error("Set AGENT_MODEL and TOOL_APPROVAL_SECRET to use /api/agent")
    return new Response("The agent is not set up", { status: 500 })
  }

  const { messages }: { messages: UIMessage[] } = await req.json()
  const result = streamText({
    model: AGENT_MODEL,
    instructions: "You help a shop team with their orders. Be brief. Look things up before you answer.",
    messages: await convertToModelMessages(messages, { tools, ignoreIncompleteToolCalls: true }),
    tools,
    // The run pauses here until someone approves in the panel.
    toolApproval: { refund_order: "user-approval" },
    // Signs each request, so a tampered client can't approve something you never asked.
    experimental_toolApprovalSecret: TOOL_APPROVAL_SECRET,
    stopWhen: isStepCount(8),
    abortSignal: req.signal,
  })
  return createUIMessageStreamResponse({ stream: toUIMessageStream({ stream: result.stream }) })
}
