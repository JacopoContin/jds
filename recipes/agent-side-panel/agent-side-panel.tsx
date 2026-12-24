"use client"

import * as React from "react"

import {
  AgentPanel,
  AgentPanelBody,
  AgentPanelFooter,
  AgentPanelHeader,
  AgentPanelVoiceButton,
  AgentPanelVoiceExit,
  type PanelMode,
} from "@/components/ai/agent-panel"
import { Approval } from "@/components/ai/approval"
import { Conversation, ConversationContent, ConversationScrollButton } from "@/components/ai/conversation"
import { Message, MessageContent } from "@/components/ai/message"
import {
  PromptInput,
  PromptInputAttachButton,
  PromptInputFrame,
  PromptInputHeader,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputToolbar,
  PromptInputTools,
} from "@/components/ai/prompt-input"
import { PromptInputMic } from "@/components/ai/prompt-input-mic"
import { Response } from "@/components/ai/response"
import { TypingIndicator } from "@/components/ai/shimmer"
import { ToolCall, ToolCallContent, ToolCallHeader, ToolCallSection } from "@/components/ai/tool-call"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { LiveTranscript } from "@/components/voice/live-transcript"
import { PushToTalk } from "@/components/voice/push-to-talk"
import { VoiceOrb, type VoiceState } from "@/components/voice/voice-orb"
import { FileIcon, VoiceIcon } from "@/lib/icons"

import type { PanelMessage, PanelSession, PanelTool } from "./session"

/** Panel styling, exactly as the Side Panel Studio generates it. */
type PanelStyle = Pick<
  React.ComponentProps<typeof AgentPanel>,
  "side" | "variant" | "surface" | "width" | "inset" | "motion" | "contained"
>

/** Orb styling for voice mode, exactly as the Voice Orb Studio generates it. */
type PanelOrb = Omit<React.ComponentProps<typeof VoiceOrb>, "state" | "level">

/** What a custom composer gets: the same names the Prompt Input Studio's code uses. */
type ComposerApi = PanelSession["chat"]

/** How a tool call reads to the person approving it. */
type ToolCopy = { title: string; description?: string; approveLabel?: string }

/** "refund_order" or "refundOrder" to "Refund order". */
const humanize = (name: string) => {
  const words = name.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/[_.-]+/g, " ").toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const stateLabel: Record<VoiceState, string> = {
  idle: "Hold to talk",
  connecting: "Connecting…",
  listening: "Listening…",
  thinking: "Thinking…",
  speaking: "Speaking…",
  error: "Couldn't connect",
}

/** One tool call, and the decision it waits for. The exact input shows unless you describe it. */
function PanelToolCall({
  tool,
  copy,
  onRespond,
}: {
  tool: PanelTool
  copy?: ToolCopy
  onRespond?: (approved: boolean) => void
}) {
  const { approval } = tool
  return (
    <div className="flex w-full flex-col gap-2">
      <ToolCall>
        <ToolCallHeader name={tool.name} state={tool.state} />
        <ToolCallContent>
          <ToolCallSection label="Input" value={tool.input} />
          <ToolCallSection label="Output" value={tool.output} error={tool.error} />
        </ToolCallContent>
      </ToolCall>
      {approval && (
        <Approval
          title={copy?.title ?? `${humanize(tool.name)}?`}
          description={copy?.description ?? approval.reason}
          approveLabel={copy?.approveLabel}
          decision={approval.decision}
          onApprove={() => onRespond?.(true)}
          onDeny={() => onRespond?.(false)}
        >
          {!copy && approval.decision === "pending" && tool.input !== undefined && (
            <pre className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs leading-relaxed">
              {JSON.stringify(tool.input, null, 2)}
            </pre>
          )}
        </Approval>
      )}
    </div>
  )
}

/**
 * An agent side panel over your app: chat, tool calls with approvals, dictation and a
 * hold-to-talk voice mode whose turns land back in the chat. Style it with `panel` and `orb` from the Studio, swap the
 * composer with `composer`, and pass any `PanelSession`; `useSimulatedPanel` plays a sample.
 */
function AgentSidePanel({
  session,
  open,
  onOpenChange,
  panel,
  orb,
  title = "Agent",
  context,
  placeholder = "Ask about this page…",
  composer,
  describeTool,
}: {
  session: PanelSession
  open: boolean
  onOpenChange?: (open: boolean) => void
  /** Paste the props from the Side Panel Studio. */
  panel?: PanelStyle
  /** Paste the props from the Voice Orb Studio. Without it, the orb follows the nearest VoiceOrbProvider. */
  orb?: PanelOrb
  title?: string
  /** What the agent is looking at, shown above the composer, e.g. "Orders · 128 rows". */
  context?: string
  placeholder?: string
  /** Replace the default composer, e.g. with code from the Prompt Input Studio. */
  composer?: (api: ComposerApi) => React.ReactNode
  /** Say what an approval does in your product's words. Include everything the person is agreeing to. */
  describeTool?: (tool: PanelTool) => ToolCopy | undefined
}) {
  const { chat, voice } = session
  const [mode, setMode] = React.useState<PanelMode>("chat")
  // One way out of voice mode, whether from the exit button or the header switch.
  const changeMode = (next: PanelMode) => {
    if (mode === "voice" && next === "chat") voice?.end()
    setMode(next)
  }

  const renderParts = (m: PanelMessage, streaming: boolean) => {
    const parts = m.parts ?? (m.text ? [{ type: "text" as const, id: m.id, text: m.text }] : [])
    if (parts.length === 0) return streaming ? <TypingIndicator /> : null
    return parts.map((part) => {
      if (part.type === "tool")
        return (
          <PanelToolCall
            key={part.id}
            tool={part}
            copy={describeTool?.(part)}
            onRespond={(approved) => part.approval && chat.respond?.({ id: part.approval.id, approved })}
          />
        )
      if (part.type === "file")
        return (
          <span key={part.id} className="flex items-center gap-1.5 text-sm">
            <FileIcon className="size-4 shrink-0" />
            {part.name}
          </span>
        )
      if (m.from === "user") return <React.Fragment key={part.id}>{part.text}</React.Fragment>
      return (
        <Response key={part.id} isAnimating={streaming}>
          {part.text}
        </Response>
      )
    })
  }

  const input = (
    <PromptInput status={chat.status} onSubmit={({ text, files }) => chat.sendMessage({ text, files })}>
      <PromptInputTextarea placeholder={placeholder} />
      <PromptInputToolbar>
        <PromptInputTools>
          <PromptInputAttachButton />
        </PromptInputTools>
        <div className="flex min-w-0 items-center gap-1">
          <PromptInputMic />
          {voice && <AgentPanelVoiceButton />}
          <PromptInputSubmit onStop={chat.stop} />
        </div>
      </PromptInputToolbar>
    </PromptInput>
  )

  return (
    <AgentPanel {...panel} open={open} onOpenChange={onOpenChange} mode={mode} onModeChange={changeMode}>
      <AgentPanelHeader title={title} />
      <AgentPanelBody
        chat={
          <Conversation>
            <ConversationContent className="gap-5 px-4 py-4">
              {chat.messages.length === 0 && (
                <div className="flex flex-col items-center gap-2 py-16 text-center">
                  <p className="text-sm font-medium">Ask about this page</p>
                  <p className="text-sm text-muted-foreground">
                    {voice ? "Type, dictate with the mic, or switch to voice." : "Type or dictate with the mic."}
                  </p>
                </div>
              )}
              {chat.messages.map((m, i) => (
                <Message key={m.id} from={m.from}>
                  <MessageContent>
                    {renderParts(m, chat.status === "streaming" && i === chat.messages.length - 1)}
                    {m.via === "voice" && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground">
                        <VoiceIcon className="size-3" />
                        Voice
                      </span>
                    )}
                  </MessageContent>
                </Message>
              ))}
              {chat.status === "submitted" && (
                <Message from="assistant">
                  <MessageContent>
                    <TypingIndicator />
                  </MessageContent>
                </Message>
              )}
              {chat.error && (
                <div role="alert" className="flex flex-col items-start gap-2 text-sm">
                  <p className="text-destructive">{chat.error}</p>
                  {chat.retry && (
                    <Button variant="outline" size="sm" onClick={chat.retry}>
                      Try again
                    </Button>
                  )}
                </div>
              )}
            </ConversationContent>
            <ConversationScrollButton />
          </Conversation>
        }
        voice={
          voice && (
            <div className="flex min-h-0 flex-1 flex-col items-center gap-4 px-6 py-6">
              <VoiceOrb size={160} {...orb} state={voice.state} level={voice.level} />
              <p className="flex h-5 items-center gap-1.5 text-sm text-muted-foreground">
                {stateLabel[voice.state]}
                {voice.state === "idle" && <Kbd>Space</Kbd>}
              </p>
              <LiveTranscript segments={voice.transcript} className="min-h-0 w-full flex-1 overflow-y-auto" />
              <div className="flex shrink-0 flex-col items-center gap-3">
                <PushToTalk onPressStart={voice.start} onPressEnd={voice.release} level={voice.level} />
                <AgentPanelVoiceExit />
              </div>
            </div>
          )
        }
      />
      <AgentPanelFooter>
        {composer ? (
          composer(chat)
        ) : context ? (
          <PromptInputFrame>
            <PromptInputHeader icon={<FileIcon />}>{context}</PromptInputHeader>
            {input}
          </PromptInputFrame>
        ) : (
          input
        )}
      </AgentPanelFooter>
    </AgentPanel>
  )
}

export { AgentSidePanel, type ComposerApi, type PanelOrb, type PanelStyle, type ToolCopy }
