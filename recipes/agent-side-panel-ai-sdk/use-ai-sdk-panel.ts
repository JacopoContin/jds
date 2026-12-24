"use client"

import * as React from "react"
import { useChat } from "@ai-sdk/react"
import {
  DefaultChatTransport,
  getToolName,
  isToolUIPart,
  lastAssistantMessageIsCompleteWithApprovalResponses,
  type UIMessage,
} from "ai"

import { toFileList } from "@/components/ai/prompt-input"

import type { PanelMessage, PanelPart, PanelSession } from "../agent-side-panel/session"

/**
 * Turns the AI SDK's messages into what the panel shows. `active` is true while a reply is
 * on its way: tool calls left unfinished after that were cut off, by Stop or a lost connection.
 */
function toPanelMessages(messages: UIMessage[], active: boolean): PanelMessage[] {
  return messages
    .filter((m) => m.role !== "system")
    .map((m) => {
      const current = m === messages.at(-1)
      const parts = m.parts.flatMap((part, i): PanelPart[] => {
        if (part.type === "text") return part.text ? [{ type: "text", id: `${m.id}-${i}`, text: part.text }] : []
        if (part.type === "file") return [{ type: "file", id: `${m.id}-${i}`, name: part.filename ?? "Attachment" }]
        if (!isToolUIPart(part)) return []

        const tool = { type: "tool" as const, id: part.toolCallId, name: getToolName(part), input: part.input }
        // Asking something else instead of answering drops the request: the server ignores it from then on.
        if (part.state === "approval-requested" && !current) return [{ ...tool, state: "output-denied" }]
        const running = part.state === "input-streaming" || part.state === "input-available"
        if (running && !(active && current))
          return [{ ...tool, state: "output-error", error: "Stopped. It may not have finished." }]

        return [
          {
            ...tool,
            state: part.state,
            output: part.state === "output-available" ? part.output : undefined,
            error: part.state === "output-error" ? part.errorText : undefined,
            // Automatic approvals are decided by your server's rules, so there is nothing to ask.
            approval:
              part.approval && !part.approval.isAutomatic
                ? {
                    id: part.approval.id,
                    reason: part.approval.requestReason,
                    decision:
                      part.state === "approval-requested" ? "pending" : part.approval.approved ? "approved" : "denied",
                  }
                : undefined,
          },
        ]
      })
      return {
        id: m.id,
        from: m.role === "user" ? "user" : "assistant",
        text: parts.map((p) => (p.type === "text" ? p.text : "")).join(""),
        parts,
      }
    })
}

/**
 * Where to pick up after a failed reply: right after the last tool call that already has a
 * result or an answer, so finished work is kept instead of run again. Undefined when there is
 * none, and the whole reply can be asked for again.
 */
function resumePoint(message: UIMessage | undefined): UIMessage | undefined {
  if (message?.role !== "assistant") return undefined
  const settled = (part: UIMessage["parts"][number]) =>
    isToolUIPart(part) &&
    ((part.state === "output-available" && !part.preliminary) ||
      part.state === "output-error" ||
      part.state === "output-denied" ||
      part.state === "approval-responded")
  const last = message.parts.findLastIndex(settled)
  if (last === -1) return undefined
  return {
    ...message,
    parts: message.parts.slice(0, last + 1).filter((part) => !isToolUIPart(part) || settled(part)),
  }
}

/** A PanelSession backed by the AI SDK. `api` is the route that streams the agent's replies. */
function useAiSdkPanel({ api = "/api/agent" }: { api?: string } = {}): PanelSession {
  const [transport] = React.useState(() => new DefaultChatTransport({ api }))
  const { messages, status, error, sendMessage, setMessages, regenerate, stop, addToolApprovalResponse } = useChat({
    transport,
    // Carry on once every approval has an answer.
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  })
  const active = status === "submitted" || status === "streaming"

  return {
    chat: {
      messages: toPanelMessages(messages, active),
      status,
      error: error && "Couldn't get a reply. Check your connection and try again.",
      sendMessage: ({ text, files = [] }) => void sendMessage({ text, files: toFileList(files) }),
      stop: () => void stop(),
      retry: () => {
        const resume = resumePoint(messages.at(-1))
        if (!resume) return void regenerate()
        setMessages([...messages.slice(0, -1), resume])
        void sendMessage()
      },
      respond: ({ id, approved }) => void addToolApprovalResponse({ id, approved }),
    },
  }
}

export { resumePoint, toPanelMessages, useAiSdkPanel }
