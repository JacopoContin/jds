"use client"

import * as React from "react"

import type { ApprovalDecision } from "@/components/ai/approval"
import type { ChatStatus } from "@/components/ai/prompt-input"
import type { ToolState } from "@/components/ai/tool-call"
import type { TranscriptSegment } from "@/components/voice/live-transcript"
import type { VoiceState } from "@/components/voice/voice-orb"
import { useSimulatedSpectrum } from "@/hooks/use-simulated-spectrum"

/** Something the agent did, or wants to do. */
type PanelTool = {
  type: "tool"
  id: string
  name: string
  state: ToolState
  input?: unknown
  output?: unknown
  error?: string
  /** Set when a person has to agree first. It stays once answered, as the record of the decision. */
  approval?: { id: string; decision: ApprovalDecision; reason?: string }
}

type PanelPart = { type: "text"; id: string; text: string } | { type: "file"; id: string; name: string } | PanelTool

type PanelMessage = {
  id: string
  from: "user" | "assistant"
  text: string
  /** The message in order: text, attachments and tool calls. Without it, the panel shows `text`. */
  parts?: PanelPart[]
  via?: "voice"
}

/**
 * Everything <AgentSidePanel> reads. `chat` has the shape of the AI SDK's useChat
 * (messages, status, sendMessage, stop), with messages reduced to what the panel shows.
 * `voice` drives hold-to-talk; leave it out to hide voice mode. `useSimulatedPanel` is a
 * scripted stand-in.
 */
type PanelSession = {
  chat: {
    messages: PanelMessage[]
    status: ChatStatus
    sendMessage: (message: { text: string; files?: File[] }) => void
    stop: () => void
    /** What went wrong, in words for the person reading it. */
    error?: string
    /** Ask again after an error. */
    retry?: () => void
    /** Answer a tool call that is waiting for approval. */
    respond?: (answer: { id: string; approved: boolean }) => void
  }
  voice?: {
    state: VoiceState
    /** Loudness 0 to 1 of whoever is talking. */
    level: number
    transcript: TranscriptSegment[]
    /** Hold to talk: start listening. */
    start: () => void
    /** Release: stop listening and let the agent answer. */
    release: () => void
    /** Leave voice mode. Implementations add the spoken turns to the chat. */
    end: () => void
  }
}

const REPLY = `Three orders are overdue by more than a week:

- **#4817** · Maria Rossi · 9 days
- **#4802** · Ken Adams · 12 days
- **#4795** · Lea Martin · 15 days

All three shipped with the same carrier. Want me to open a claim and email the customers?`

const CLAIM = { orders: ["4817", "4802", "4795"], carrier: "Northline", notify: true }
const CLAIM_APPROVED = "Claims are open for all three orders, and the customers have an email with the update."
const CLAIM_DENIED = "Okay, I left the orders as they are. Nothing was sent."

const VOICE_USER = "Open a claim for all three and email them."
const VOICE_AGENT = "Done. Claims are open and the customers have an email with the tracking update."

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * A scripted session. The first message looks up overdue orders, the next one asks to open a
 * claim and waits for approval, and voice plays one exchange.
 */
function useSimulatedPanel(): PanelSession {
  const [messages, setMessages] = React.useState<PanelMessage[]>([])
  const [status, setStatus] = React.useState<ChatStatus>("ready")
  const [voiceState, setVoiceState] = React.useState<VoiceState>("idle")
  const [transcript, setTranscript] = React.useState<TranscriptSegment[]>([])
  const run = React.useRef(0)
  const timers = React.useRef<ReturnType<typeof setTimeout>[]>([])
  const { level } = useSimulatedSpectrum(voiceState === "listening" || voiceState === "speaking")

  const clear = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }
  React.useEffect(() => clear, [])

  /** Types `text` into transcript segment `id` a word at a time. */
  const typeInto = (id: string, text: string, speed: number, done?: () => void) => {
    const words = text.split(" ")
    words.forEach((_, i) =>
      timers.current.push(
        setTimeout(() => {
          setTranscript((list) =>
            list.map((s) =>
              s.id === id ? { ...s, text: words.slice(0, i + 1).join(" "), final: i === words.length - 1 } : s,
            ),
          )
          if (i === words.length - 1) done?.()
        }, speed * (i + 1)),
      ),
    )
  }

  const patch = (id: string, change: (parts: PanelPart[]) => PanelPart[]) =>
    setMessages((list) =>
      list.map((m) => {
        if (m.id !== id) return m
        const parts = change(m.parts ?? [])
        return { ...m, parts, text: parts.map((p) => (p.type === "text" ? p.text : "")).join("") }
      }),
    )

  const setTool = (messageId: string, toolId: string, next: Partial<PanelTool>) =>
    patch(messageId, (parts) => parts.map((p) => (p.type === "tool" && p.id === toolId ? { ...p, ...next } : p)))

  /** Streams `text` onto the end of a message. Resolves to false if the run was stopped. */
  const stream = async (messageId: string, text: string, alive: () => boolean) => {
    const id = `t-${Date.now()}`
    patch(messageId, (parts) => [...parts, { type: "text", id, text: "" }])
    let out = ""
    for (const word of text.split(/(\s+)/)) {
      if (!alive()) return false
      out += word
      const snapshot = out
      patch(messageId, (parts) => parts.map((p) => (p.id === id && p.type === "text" ? { ...p, text: snapshot } : p)))
      await wait(18 + Math.random() * 18)
    }
    return alive()
  }

  const begin = () => {
    const id = ++run.current
    return () => run.current === id
  }

  const sendMessage = async ({ text }: { text: string }) => {
    if (!text) return
    const alive = begin()
    const replyId = `a-${Date.now()}`
    const toolId = `tool-${Date.now()}`
    const looked = messages.some((m) => m.parts?.some((p) => p.type === "tool"))
    setMessages((m) => [
      // Moving on without answering drops the request.
      ...m.map((x) => ({
        ...x,
        parts: x.parts?.map((p) =>
          p.type === "tool" && p.approval?.decision === "pending"
            ? { ...p, state: "output-denied" as const, approval: undefined }
            : p,
        ),
      })),
      { id: `u-${Date.now()}`, from: "user", text },
    ])
    setStatus("submitted")
    await wait(700)
    if (!alive()) return
    setStatus("streaming")

    if (looked) {
      setMessages((m) => [
        ...m,
        {
          id: replyId,
          from: "assistant",
          text: "",
          parts: [
            {
              type: "tool",
              id: toolId,
              name: "open_claim",
              state: "approval-requested",
              input: CLAIM,
              approval: { id: toolId, decision: "pending", reason: "This emails three customers." },
            },
          ],
        },
      ])
      return setStatus("ready")
    }

    setMessages((m) => [
      ...m,
      {
        id: replyId,
        from: "assistant",
        text: "",
        parts: [{ type: "tool", id: toolId, name: "find_overdue_orders", state: "input-available", input: { minDaysLate: 7 } }],
      },
    ])
    await wait(900)
    if (!alive()) return
    setTool(replyId, toolId, { state: "output-available", output: { found: 3 } })
    if (await stream(replyId, REPLY, alive)) setStatus("ready")
  }

  const respond = async ({ id, approved }: { id: string; approved: boolean }) => {
    const message = messages.find((m) => m.parts?.some((p) => p.type === "tool" && p.approval?.id === id))
    if (!message) return
    const alive = begin()
    setStatus("streaming")
    const approval = { id, decision: approved ? ("approved" as const) : ("denied" as const) }
    setTool(message.id, id, { state: approved ? "input-available" : "output-denied", approval })
    await wait(approved ? 1100 : 400)
    if (!alive()) return
    if (approved) setTool(message.id, id, { state: "output-available", output: { claims: 3, emailed: 3 } })
    if (await stream(message.id, approved ? CLAIM_APPROVED : CLAIM_DENIED, alive)) setStatus("ready")
  }

  return {
    chat: {
      messages,
      status,
      sendMessage,
      stop: () => {
        run.current++
        setStatus("ready")
        // Whatever was still running stops with it.
        setMessages((list) =>
          list.map((m) => ({
            ...m,
            parts: m.parts?.map((p) =>
              p.type === "tool" && p.state === "input-available"
                ? { ...p, state: "output-error" as const, error: "Stopped. It may not have finished." }
                : p,
            ),
          })),
        )
      },
      respond,
    },
    voice: {
      state: voiceState,
      level,
      transcript,
      start: () => {
        clear()
        setVoiceState("listening")
        const id = `vu-${Date.now()}`
        setTranscript([{ id, speaker: "user", text: "", final: false }])
        typeInto(id, VOICE_USER, 180)
      },
      release: () => {
        clear()
        setTranscript((list) => list.map((s) => (s.speaker === "user" ? { ...s, text: VOICE_USER, final: true } : s)))
        setVoiceState("thinking")
        timers.current.push(
          setTimeout(() => {
            setVoiceState("speaking")
            const id = `va-${Date.now()}`
            setTranscript((list) => [...list, { id, speaker: "agent", text: "", final: false }])
            typeInto(id, VOICE_AGENT, 160, () => timers.current.push(setTimeout(() => setVoiceState("idle"), 400)))
          }, 1200),
        )
      },
      end: () => {
        clear()
        setVoiceState("idle")
        // Spoken turns land back in the chat, marked as voice.
        setMessages((m) => [
          ...m,
          ...transcript
            .filter((s) => s.text)
            .map((s) => ({
              id: s.id,
              from: s.speaker === "user" ? ("user" as const) : ("assistant" as const),
              text: s.text,
              via: "voice" as const,
            })),
        ])
        setTranscript([])
      },
    },
  }
}

export { useSimulatedPanel, type PanelMessage, type PanelPart, type PanelSession, type PanelTool }
