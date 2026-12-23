export type Prop = { name: string; type: string; default?: string; description: string }

export type ComponentDoc = {
  slug: string
  title: string
  description: string
  /** Agent, voice and effects are the catalog; foundations are the primitives they build on. */
  group: "ai" | "voice" | "effects" | "foundations"
  /** Source files, relative to the repo root. Shown in the Code tab and shipped by the registry. */
  files: string[]
  usage: string
  examples?: { name: string; title: string }[]
  api?: { component: string; props: Prop[] }[]
  isNew?: boolean
  /**
   * Add-on to another component: documented as a section on the parent's page
   * (anchored at `#${section}`) instead of its own page. Still its own registry item.
   */
  parent?: { slug: string; section: string }
  /**
   * JDS Pro: installed from the license-gated `@jds-pro` registry. `files` are paths in the
   * private pro repo, so their source is never read here, shipped by the public registry or
   * shown in the docs.
   */
  pro?: boolean
}

export const components: ComponentDoc[] = [
  // Agent
  {
    slug: "conversation",
    title: "Conversation",
    description:
      "Scroll container for a chat thread. Stays pinned to the bottom while tokens stream and lets go when the user scrolls up.",
    group: "ai",
    files: ["components/ai/conversation.tsx", "hooks/use-stick-to-bottom.ts"],
    usage: `import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai/conversation"

<Conversation>
  <ConversationContent>{/* messages */}</ConversationContent>
  <ConversationScrollButton />
</Conversation>`,
    examples: [{ name: "conversation-empty", title: "Empty state" }],
    api: [
      {
        component: "Conversation",
        props: [
          {
            name: "bubbles",
            type: '"user" | "all" | "none"',
            default: '"user"',
            description: "Who gets a bubble. Applies to every Message inside.",
          },
          {
            name: "shape",
            type: '"tail" | "round" | "square"',
            default: '"tail"',
            description: "Bubble corners: a tail toward the speaker, fully round, or squarer.",
          },
          {
            name: "density",
            type: '"comfortable" | "compact"',
            default: '"comfortable"',
            description: "Spacing between and inside messages. Compact suits side panels.",
          },
        ],
      },
      {
        component: "ConversationEmpty",
        props: [
          {
            name: "title",
            type: "string",
            default: '"Start a conversation"',
            description: "Heading shown before the first message.",
          },
          { name: "description", type: "string", description: "Supporting text." },
          { name: "icon", type: "ReactNode", description: "Optional icon above the title." },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "message",
    title: "Message",
    description: "A single turn from the user or the assistant, with hover-revealed actions.",
    group: "ai",
    files: ["components/ai/message.tsx"],
    usage: `import { Message, MessageContent } from "@/components/ai/message"

<Message from="user">
  <MessageContent>Summarize this thread.</MessageContent>
</Message>`,
    api: [
      {
        component: "Message",
        props: [
          { name: "from", type: '"user" | "assistant" | "system"', description: "Sets alignment and bubble style." },
        ],
      },
      {
        component: "MessageStyleProvider",
        props: [
          {
            name: "bubbles",
            type: '"user" | "all" | "none"',
            default: '"user"',
            description: "Who gets a bubble. For messages outside a Conversation.",
          },
          {
            name: "shape",
            type: '"tail" | "round" | "square"',
            default: '"tail"',
            description: "Bubble corners: a tail toward the speaker, fully round, or squarer.",
          },
          {
            name: "density",
            type: '"comfortable" | "compact"',
            default: '"comfortable"',
            description: "Spacing between and inside messages. Compact suits side panels.",
          },
        ],
      },
      {
        component: "MessageAction",
        props: [{ name: "label", type: "string", description: "Accessible name and tooltip text." }],
      },
    ],
    isNew: true,
  },
  {
    slug: "command-bar",
    title: "Command Bar",
    description:
      "A ⌘K palette that also asks the agent. Typing filters commands; the Ask row turns the same text into a question, and the answer replaces the list until Escape. Choose whether Enter asks or runs a command.",
    group: "ai",
    files: ["components/ai/command-bar.tsx"],
    usage: `import {
  CommandBar,
  CommandBarAnswer,
  CommandBarAsk,
  CommandBarDialog,
  CommandBarFooter,
  CommandBarInput,
  CommandBarList,
} from "@/components/ai/command-bar"
import { CommandGroup, CommandItem } from "@/components/ui/command"

<CommandBarDialog>
  <CommandBar onAsk={(question) => sendMessage({ text: question })}>
    <CommandBarInput />
    <CommandBarList>
      <CommandBarAsk />
      <CommandGroup heading="Actions">
        <CommandItem onSelect={newInvoice}>New invoice</CommandItem>
      </CommandGroup>
    </CommandBarList>
    <CommandBarAnswer actions={<Button onClick={openChat}>Continue in chat</Button>}>
      <Response>{answer}</Response>
    </CommandBarAnswer>
    <CommandBarFooter />
  </CommandBar>
</CommandBarDialog>`,
    api: [
      {
        component: "CommandBar",
        props: [
          { name: "onAsk", type: "(question: string) => void", description: "Called when someone asks. Stream the reply into CommandBarAnswer." },
          { name: "onBack", type: "() => void", description: "Called when leaving the answer, e.g. to cancel a stream." },
        ],
      },
      {
        component: "CommandBarAsk",
        props: [
          {
            name: "label",
            type: "string",
            default: '"Ask AI"',
            description:
              "Row text before the question. Place the row before your groups to make Enter ask, after them to make Enter run the best-matching command.",
          },
        ],
      },
      {
        component: "CommandBarAnswer",
        props: [{ name: "actions", type: "ReactNode", description: "Buttons under the answer, like Copy or Continue in chat." }],
      },
      {
        component: "CommandBarDialog",
        props: [
          { name: "hotkey", type: "string | false", default: '"k"', description: "Toggles with ⌘ or Ctrl plus this key." },
          { name: "open", type: "boolean", description: "Controlled open state. Leave out to let the hotkey manage it." },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "prompt-input",
    title: "Prompt Input",
    description:
      "Composer for chat and agent apps. Enter to send, Shift+Enter for a new line, paste or drop files, stop while streaming.",
    group: "ai",
    files: ["components/ai/prompt-input.tsx"],
    usage: `import {
  PromptInput,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputToolbar,
  PromptInputTools,
  PromptInputAttachButton,
  PromptInputAttachments,
  toFileList,
} from "@/components/ai/prompt-input"

const { status, sendMessage, stop } = useChat()

<PromptInput status={status} onSubmit={({ text, files }) => sendMessage({ text, files: toFileList(files) })}>
  <PromptInputAttachments />
  <PromptInputTextarea />
  <PromptInputToolbar>
    <PromptInputTools>
      <PromptInputAttachButton />
    </PromptInputTools>
    <PromptInputSubmit onStop={stop} />
  </PromptInputToolbar>
</PromptInput>`,
    examples: [{ name: "prompt-input-frame", title: "With context and options" }],
    api: [
      {
        component: "PromptInput",
        props: [
          {
            name: "onSubmit",
            type: "({ text, files }) => void",
            description: "Called on the send key or the send button. Input clears after.",
          },
          {
            name: "status",
            type: '"ready" | "submitted" | "streaming" | "error"',
            default: '"ready"',
            description: "Matches AI SDK useChat. Drives the submit button.",
          },
          { name: "value", type: "string", description: "Controlled value." },
          { name: "onValueChange", type: "(value: string) => void", description: "Change handler for controlled use." },
          {
            name: "submitOn",
            type: '"enter" | "mod-enter"',
            default: '"enter"',
            description:
              "Enter sends and Shift+Enter adds a line, or ⌘/Ctrl+Enter sends and Enter adds a line (better for long prompts and code).",
          },
          { name: "accept", type: "string", description: "File types for the picker." },
        ],
      },
      {
        component: "toFileList",
        props: [{ name: "files", type: "File[]", description: "Returns the FileList that useChat's sendMessage takes." }],
      },
      {
        component: "PromptInputSubmit",
        props: [{ name: "onStop", type: "() => void", description: "Called when pressed while streaming." }],
      },
      {
        component: "PromptInputFrame",
        props: [
          {
            name: "children",
            type: "ReactNode",
            description:
              "An optional PromptInputHeader, the PromptInput, and an optional PromptInputFooter. Header and footer animate when added or removed.",
          },
        ],
      },
      {
        component: "PromptInputHeader",
        props: [{ name: "icon", type: "ReactNode", description: "Shown before the context text." }],
      },
      {
        component: "PromptInputOption",
        props: [
          { name: "icon", type: "ReactNode", description: "Shown before the label." },
          { name: "pressed", type: "boolean", description: "Controlled state. Or use defaultPressed." },
          { name: "onPressedChange", type: "(pressed: boolean) => void", description: "" },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "prompt-input-mic",
    title: "Dictation",
    description:
      "Dictation for the prompt input. Speech is transcribed into the textarea as you talk, so it can be reviewed before sending.",
    group: "ai",
    parent: { slug: "prompt-input", section: "dictation" },
    files: ["components/ai/prompt-input-mic.tsx", "hooks/use-speech-recognition.ts"],
    usage: `import { PromptInputMic } from "@/components/ai/prompt-input-mic"

<PromptInputToolbar>
  <PromptInputTools />
  <PromptInputMic />
  <PromptInputSubmit />
</PromptInputToolbar>`,
    api: [
      {
        component: "PromptInputMic",
        props: [
          {
            name: "lang",
            type: "string",
            default: "navigator.language",
            description: 'BCP 47 language for recognition, e.g. "it-IT".',
          },
        ],
      },
      {
        component: "useSpeechRecognition",
        props: [
          {
            name: "returns",
            type: "{ supported, listening, transcript, error, start, stop }",
            description:
              "Web Speech API. Chrome, Edge and Safari. Elsewhere supported is false and the mic disables itself.",
          },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "response",
    title: "Response",
    description:
      "Markdown renderer that is safe to stream. Closes unterminated syntax as it arrives and highlights code with Shiki.",
    group: "ai",
    files: ["components/ai/response.tsx"],
    usage: `import { Response } from "@/components/ai/response"

<Response isAnimating={status === "streaming"}>{part.text}</Response>`,
    api: [
      {
        component: "Response",
        props: [
          { name: "children", type: "string", description: "Markdown source." },
          {
            name: "isAnimating",
            type: "boolean",
            default: "false",
            description: "Streaming mode: fades in new tokens and repairs partial syntax.",
          },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "reasoning",
    title: "Reasoning",
    description: "Model thinking, open while it streams, then collapsed to a one-line summary with the time it took.",
    group: "ai",
    files: ["components/ai/reasoning.tsx"],
    usage: `import { Reasoning, ReasoningContent, ReasoningTrigger } from "@/components/ai/reasoning"

<Reasoning isStreaming={isStreaming}>
  <ReasoningTrigger />
  <ReasoningContent>{part.text}</ReasoningContent>
</Reasoning>`,
    api: [
      {
        component: "Reasoning",
        props: [
          {
            name: "isStreaming",
            type: "boolean",
            default: "false",
            description: "Opens the panel and runs the timer. Collapses once when it turns false.",
          },
          {
            name: "duration",
            type: "number",
            description: "Seconds spent thinking. Measured automatically if omitted.",
          },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "tool-call",
    title: "Tool Call",
    description: "What the agent called, with what input, and what came back. States match AI SDK tool parts.",
    group: "ai",
    files: ["components/ai/tool-call.tsx"],
    usage: `import { ToolCall, ToolCallContent, ToolCallHeader, ToolCallSection } from "@/components/ai/tool-call"

<ToolCall>
  <ToolCallHeader name="orders.lookup" state={part.state} />
  <ToolCallContent>
    <ToolCallSection label="Input" value={part.input} />
    <ToolCallSection label="Output" value={part.output} error={part.errorText} />
  </ToolCallContent>
</ToolCall>`,
    api: [
      {
        component: "ToolCallHeader",
        props: [
          { name: "name", type: "string", description: "Tool name." },
          {
            name: "state",
            type: '"input-streaming" | "input-available" | "approval-requested" | "approval-responded" | "output-available" | "output-error" | "output-denied"',
            description: "Pending, running, needs approval, answered, done, failed, denied.",
          },
        ],
      },
      {
        component: "ToolCallSection",
        props: [
          { name: "label", type: "string", description: "Section heading." },
          { name: "value", type: "unknown", description: "Rendered as JSON unless it is a string." },
          { name: "error", type: "string", description: "Shown in destructive style instead of value." },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "approval",
    title: "Approval",
    description:
      "Human-in-the-loop gate. The agent pauses on an irreversible action until the user approves or denies it.",
    group: "ai",
    files: ["components/ai/approval.tsx"],
    usage: `import { Approval } from "@/components/ai/approval"

<Approval
  title="Refund €68.90 to Maria Rossi"
  description="This can't be undone."
  decision={decision}
  onApprove={() => addToolApprovalResponse({ id: part.approval.id, approved: true })}
  onDeny={() => addToolApprovalResponse({ id: part.approval.id, approved: false })}
/>`,
    api: [
      {
        component: "Approval",
        props: [
          { name: "title", type: "ReactNode", description: "The action, in plain words." },
          { name: "description", type: "ReactNode", description: "Consequences." },
          {
            name: "decision",
            type: '"pending" | "approved" | "denied"',
            default: '"pending"',
            description: "Resolved state replaces the buttons.",
          },
          { name: "onApprove", type: "() => void", description: "" },
          { name: "onDeny", type: "() => void", description: "" },
          {
            name: "approveLabel",
            type: "string",
            default: '"Approve"',
            description: "Use the verb: Refund, Delete, Send.",
          },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "agent-runs",
    title: "Agent Runs",
    description:
      "Every agent working for you, from a status in your side panel's header or a nav item: what's running and what needs you, approve in place, or open a run in the panel.",
    group: "ai",
    files: ["components/ai/agent-runs.tsx"],
    usage: `import { AgentRuns } from "@/components/ai/agent-runs"

<AgentRuns runs={runs} onOpen={openInPanel} onApprove={approve} onDeny={deny} />`,
    api: [
      {
        component: "AgentRuns",
        props: [
          {
            name: "runs",
            type: "AgentRun[]",
            description: "id, title, agent, status (needs-you, running, done), detail, startedAt for a live timer, duration.",
          },
          { name: "onOpen", type: "(id: string) => void", description: "A run was picked: show its thread in your panel." },
          { name: "onApprove", type: "(id: string) => void", description: "Approve a run that needs you, from the list." },
          { name: "onDeny", type: "(id: string) => void", description: "Deny it." },
          { name: "onOpenAll", type: "() => void", description: "Adds Open all, e.g. to a full agent inbox." },
          { name: "side", type: '"top" | "bottom" | "left" | "right"', default: '"bottom"', description: "Use right in a nav sidebar." },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "agent-steps",
    title: "Agent Steps",
    description: "Plan and progress for a multi-step run: what's done, what's running, what's next.",
    group: "ai",
    files: ["components/ai/agent-steps.tsx"],
    usage: `import { AgentSteps } from "@/components/ai/agent-steps"

<AgentSteps
  steps={[
    { id: "1", label: "Look up order", status: "complete" },
    { id: "2", label: "Check eligibility", status: "active" },
    { id: "3", label: "Issue refund", status: "pending" },
  ]}
/>`,
    api: [
      {
        component: "AgentSteps",
        props: [
          {
            name: "steps",
            type: "{ id, label, detail?, status }[]",
            description: 'status: "pending" | "active" | "complete" | "error"',
          },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "sources",
    title: "Sources",
    description: "Inline numbered citations with hover previews, and a strip of source cards.",
    group: "ai",
    files: ["components/ai/sources.tsx"],
    usage: `import { Citation, Sources } from "@/components/ai/sources"

<p>Refunds take 5 to 10 days <Citation index={1} source={sources[0]} />.</p>
<Sources sources={sources} />`,
    api: [
      {
        component: "Citation",
        props: [
          { name: "index", type: "number", description: "Number shown in the marker." },
          { name: "source", type: "{ url, title?, snippet? }", description: "" },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "suggestions",
    title: "Suggestions",
    description: "Follow-up prompts as a row of chips.",
    group: "ai",
    files: ["components/ai/suggestions.tsx"],
    usage: `import { Suggestion, Suggestions } from "@/components/ai/suggestions"

<Suggestions>
  <Suggestion suggestion="Draft a reply" onSelect={send} />
</Suggestions>`,
    isNew: true,
  },
  {
    slug: "shimmer",
    title: "Shimmer",
    description: "In-progress text and a typing indicator for the gap before the first token.",
    group: "ai",
    files: ["components/ai/shimmer.tsx"],
    usage: `import { Shimmer, TypingIndicator } from "@/components/ai/shimmer"

<Shimmer>Searching the web…</Shimmer>
<TypingIndicator />`,
    isNew: true,
  },

  {
    slug: "model-picker",
    title: "Model Picker",
    description:
      "Choose the model for the next message. A quiet trigger for the prompt toolbar; the menu says what each model is for.",
    group: "ai",
    files: ["components/ai/model-picker.tsx"],
    usage: `import { ModelPicker } from "@/components/ai/model-picker"

<ModelPicker
  models={[
    { id: "sonnet", name: "Claude Sonnet 5.5", description: "Balanced", capabilities: ["reasoning", "vision"], meta: "$$" },
    { id: "haiku", name: "Claude Haiku 4.5", description: "Quick answers", capabilities: ["fast"], meta: "$" },
  ]}
  value={model}
  onValueChange={setModel}
/>`,
    api: [
      {
        component: "ModelPicker",
        props: [
          {
            name: "models",
            type: "{ id, name, description?, capabilities?, meta? }[]",
            description:
              'capabilities show as small icons after the name: "reasoning" | "vision" | "fast" | "web". meta is appended to the description, like "$$" or "200k".',
          },
          { name: "value", type: "string", description: "Controlled model id. Or use defaultValue." },
          { name: "onValueChange", type: "(id: string) => void", description: "" },
          { name: "label", type: "string", description: "Optional menu heading." },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "branch",
    title: "Branch",
    description: "Step through versions of a response after regenerating. New versions are selected as they arrive.",
    group: "ai",
    files: ["components/ai/branch.tsx"],
    usage: `import { Branch, BranchContent, BranchSelector } from "@/components/ai/branch"

<Branch count={versions.length}>
  <BranchContent>
    {versions.map((v) => <Response key={v.id}>{v.text}</Response>)}
  </BranchContent>
  <BranchSelector />
</Branch>`,
    api: [
      {
        component: "Branch",
        props: [
          { name: "count", type: "number", description: "Number of versions. Growing it selects the newest." },
          { name: "index", type: "number", description: "Controlled active version." },
          { name: "onIndexChange", type: "(index: number) => void", description: "" },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "context-meter",
    title: "Context Meter",
    description:
      "How full the context window is. A small ring for the toolbar that shifts to warning at 80% and destructive at 95%, with a breakdown on hover.",
    group: "ai",
    files: ["components/ai/context-meter.tsx"],
    usage: `import { ContextMeter } from "@/components/ai/context-meter"

<ContextMeter
  used={usage.totalTokens}
  max={200_000}
  breakdown={[
    { label: "System and tools", tokens: 12_400 },
    { label: "Messages", tokens: 48_000 },
  ]}
/>`,
    api: [
      {
        component: "ContextMeter",
        props: [
          { name: "used", type: "number", description: "Tokens currently in context." },
          { name: "max", type: "number", description: "Context window size." },
          { name: "breakdown", type: "{ label, tokens }[]", description: "Shown in the hover card." },
          { name: "showLabel", type: "boolean", default: "true", description: "Percentage next to the ring." },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "prompt-input-mentions",
    title: "Mentions",
    description:
      "Type @ in the composer to mention files, tools or agents. Keyboard first; picks show as chips and are reported for sending.",
    group: "ai",
    parent: { slug: "prompt-input", section: "mentions" },
    files: ["components/ai/prompt-input-mentions.tsx"],
    usage: `import { PromptInputMentions } from "@/components/ai/prompt-input-mentions"

<PromptInput onSubmit={({ text }) => send({ text, mentions })}>
  <PromptInputMentions items={items} onMentionsChange={setMentions} />
  <PromptInputTextarea />
  …
</PromptInput>`,
    api: [
      {
        component: "PromptInputMentions",
        props: [
          {
            name: "items",
            type: '{ id, label, type: "file" | "folder" | "tool" | "agent", description? }[]',
            description: "What can be mentioned. Filtered by the text after @.",
          },
          { name: "onMentionsChange", type: "(mentions) => void", description: "Current picks. Cleared after submit." },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "prompt-input-option-menu",
    title: "Tools menu",
    description:
      "Tools like web search or deep research folded into one toolbar menu, so they fit at any width. The trigger shows the active tool, or how many are on.",
    group: "ai",
    parent: { slug: "prompt-input", section: "tools-menu" },
    files: ["components/ai/prompt-input-option-menu.tsx"],
    usage: `import { PromptInputOptionMenu } from "@/components/ai/prompt-input-option-menu"

<PromptInputTools>
  <PromptInputAttachButton />
  <PromptInputOptionMenu options={tools} value={enabled} onValueChange={setEnabled} />
</PromptInputTools>`,
    api: [
      {
        component: "PromptInputOptionMenu",
        props: [
          { name: "options", type: "{ id, label, icon?, description? }[]", description: "The tools to offer." },
          { name: "value", type: "string[]", description: "Enabled ids." },
          { name: "onValueChange", type: "(ids: string[]) => void", description: "Send it with the message." },
          { name: "label", type: "string", default: '"Tools"', description: "Trigger text when none are on, and the menu heading." },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "prompt-input-scope",
    title: "Scope",
    description:
      "Tell the agent which parts of the product it may work on. A context label and a multi-select of modules in the composer footer; nothing selected means everything.",
    group: "ai",
    parent: { slug: "prompt-input", section: "scope" },
    files: ["components/ai/prompt-input-scope.tsx"],
    usage: `import { PromptInputScope } from "@/components/ai/prompt-input-scope"

<PromptInputFrame>
  <PromptInput onSubmit={({ text }) => send({ text, scope })}>…</PromptInput>
  <PromptInputFooter>
    <PromptInputScope
      label="Workspace context"
      icon={<FolderIcon />}
      scopes={modules}
      allLabel="All modules"
      value={scope}
      onValueChange={setScope}
    />
  </PromptInputFooter>
</PromptInputFrame>`,
    api: [
      {
        component: "PromptInputScope",
        props: [
          { name: "scopes", type: "{ id, label, description? }[]", description: "What the agent can be limited to." },
          { name: "value", type: "string[]", description: "Selected ids. Empty means all; picking every scope also resets to empty." },
          { name: "onValueChange", type: "(ids: string[]) => void", description: "Send it with the message." },
          { name: "label", type: "ReactNode", description: "Context line on the left, e.g. \"Workspace context\"." },
          { name: "icon", type: "ReactNode", description: "Icon before the label." },
          { name: "allLabel", type: "string", default: '"All"', description: "Shown when nothing is selected." },
          { name: "menuLabel", type: "string", description: "Heading at the top of the menu." },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "artifact",
    title: "Artifact",
    description: "A generated document or file in its own panel beside the chat, opened from a card in the message.",
    group: "ai",
    files: ["components/ai/artifact.tsx"],
    usage: `import {
  Artifact,
  ArtifactAction,
  ArtifactActions,
  ArtifactCard,
  ArtifactContent,
  ArtifactHeader,
} from "@/components/ai/artifact"

<ArtifactCard title="Q3 pricing update" description="Document · v1" onOpen={() => setOpen(true)} />

<Artifact>
  <ArtifactHeader title="Q3 pricing update" description="Document · v1">
    <ArtifactActions>
      <ArtifactAction label="Copy"><CopyIcon /></ArtifactAction>
    </ArtifactActions>
  </ArtifactHeader>
  <ArtifactContent>…</ArtifactContent>
</Artifact>`,
    api: [
      {
        component: "ArtifactCard",
        props: [
          { name: "title", type: "string", description: "" },
          { name: "description", type: "string", description: "Kind and version." },
          { name: "kind", type: '"document" | "code"', default: '"document"', description: "Sets the icon." },
          { name: "active", type: "boolean", description: "Highlights the card while its panel is open." },
          { name: "onOpen", type: "() => void", description: "" },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "agent-panel",
    title: "Agent Panel",
    description:
      "A configurable agent side panel: docked or floating, left or right, card, page or glass surface, three entrance motions, and chat/voice modes.",
    group: "ai",
    files: ["components/ai/agent-panel.tsx"],
    usage: `import {
  AgentPanel,
  AgentPanelBody,
  AgentPanelFooter,
  AgentPanelHeader,
  AgentPanelVoiceButton,
  AgentPanelVoiceExit,
} from "@/components/ai/agent-panel"

<AgentPanel open={open} onOpenChange={setOpen} variant="floating" surface="glass">
  <AgentPanelHeader title="Agent" icon="orb" />
  <AgentPanelBody
    chat={<Conversation>…</Conversation>}
    voice={<><VoiceOrb … /><AgentPanelVoiceExit /></>}
  />
  <AgentPanelFooter>
    <PromptInput>
      <PromptInputTextarea />
      <PromptInputToolbar>
        <PromptInputTools />
        <AgentPanelVoiceButton />
        <PromptInputSubmit />
      </PromptInputToolbar>
    </PromptInput>
  </AgentPanelFooter>
</AgentPanel>`,
    api: [
      {
        component: "AgentPanel",
        props: [
          { name: "open", type: "boolean", description: "" },
          { name: "onOpenChange", type: "(open: boolean) => void", description: "Enables the close button." },
          { name: "side", type: '"left" | "right"', default: '"right"', description: "" },
          {
            name: "variant",
            type: '"docked" | "floating"',
            default: '"docked"',
            description: "Docked runs full height on an edge; floating is inset and rounded.",
          },
          {
            name: "surface",
            type: '"card" | "background" | "glass"',
            default: '"card"',
            description: "Glass blurs what is behind it.",
          },
          { name: "width", type: "number", default: "400", description: "In px, capped to the available space." },
          { name: "inset", type: "number", default: "12", description: "Edge gap when floating, in px." },
          {
            name: "motion",
            type: '"slide" | "fade" | "spring"',
            default: '"spring"',
            description: "Entrance and exit.",
          },
          {
            name: "contained",
            type: "boolean",
            default: "false",
            description: "Position inside the nearest positioned ancestor instead of the viewport.",
          },
          {
            name: "mobile",
            type: '"drawer" | "panel"',
            default: '"drawer"',
            description: "On phone-sized screens, a panel that isn't contained opens as a swipeable bottom drawer.",
          },
          { name: "mode", type: '"chat" | "voice"', description: "Controlled mode. Or defaultMode with onModeChange." },
        ],
      },
      {
        component: "AgentPanelHeader",
        props: [
          { name: "title", type: "string", default: '"Agent"', description: "" },
          {
            name: "icon",
            type: '"sparkle" | "orb" | "none"',
            default: '"sparkle"',
            description: '"orb" shows a small live Voice Orb.',
          },
          {
            name: "modes",
            type: '("chat" | "voice")[]',
            description: "Shows a chat/voice switch when there is more than one.",
          },
          { name: "showClose", type: "boolean", default: "true", description: "" },
        ],
      },
      {
        component: "AgentPanelVoiceButton",
        props: [
          {
            name: "…Button props",
            type: "ButtonProps",
            description:
              "Enters voice mode. Put it in the composer toolbar, next to send: the usual place, since people choose voice when they'd otherwise type.",
          },
        ],
      },
      {
        component: "AgentPanelVoiceExit",
        props: [
          {
            name: "children",
            type: "ReactNode",
            default: '"End voice"',
            description: "Returns to chat. Put it in the voice view.",
          },
        ],
      },
      {
        component: "AgentPanelBody",
        props: [
          { name: "chat", type: "ReactNode", description: "Shown in chat mode." },
          { name: "voice", type: "ReactNode", description: "Shown in voice mode. The footer hides in voice mode." },
        ],
      },
    ],
    examples: [],
    isNew: true,
  },
  // Voice
  {
    slug: "voice-orb",
    title: "Voice Orb",
    description:
      "Presence for a voice agent, drawn in the primary color. Ten variants: particle mesh, glowing ring, twisting ribbons, soft aura, circular bars, halftone dots, three WebGL shaders (plasma, liquid and glass), and a minimal dot for small spots. All share the same states, speed, glow and sensitivity, and react to voice level. Tune one in the Studio.",
    group: "voice",
    files: ["components/voice/voice-orb.tsx", "components/voice/face-mesh.ts"],
    usage: `import { VoiceOrb, VoiceOrbProvider } from "@/components/voice/voice-orb"

<VoiceOrb state="listening" level={level} />
<VoiceOrb variant="ring" state="thinking" />

// Or style every orb in the app once, at the root
<VoiceOrbProvider variant="glass" palette="iris" glow={0.3}>{children}</VoiceOrbProvider>`,
    examples: [
      { name: "voice-orb-variants", title: "Variants" },
      { name: "voice-orb-aura", title: "Aura palettes" },
    ],
    api: [
      {
        component: "VoiceOrb",
        props: [
          {
            name: "variant",
            type: '"particles" | "ring" | "wave" | "aura" | "bars" | "halftone" | "plasma" | "liquid" | "glass" | "dot"',
            default: 'provider, else "particles"',
            description: "Visual style. Omit to use the nearest VoiceOrbProvider.",
          },
          {
            name: "state",
            type: '"idle" | "connecting" | "listening" | "thinking" | "speaking" | "error"',
            default: '"idle"',
            description:
              "Same meaning on every variant. Connecting breathes; error turns destructive and nearly still.",
          },
          { name: "level", type: "number", default: "0", description: "Loudness 0 to 1. Smoothed with a spring." },
          {
            name: "sensitivity",
            type: "number",
            default: "1",
            description: "Multiplies level before it moves the orb, capped at 1. Raise it for quiet sources.",
          },
          { name: "speed", type: "number", default: "1", description: "Animation speed multiplier." },
          {
            name: "glow",
            type: "number",
            default: "0",
            description: "Soft light around the orb, 0 to 1. Named aura palettes glow in their own color.",
          },
          {
            name: "size",
            type: "number",
            default: "160",
            description:
              "Size in px. Wave renders 2x wide and 0.6x tall, capped to its container. Dot is built for 16 to 48px. Color follows --primary; override with a text-* class.",
          },
          {
            name: "palette",
            type: '"primary" | "iris" | "ember" | "cocoa" | "mist" | string[]',
            default: '"primary"',
            description:
              "Aura, plasma, liquid and glass. A named palette, or four colors: base, then three fields. Primary builds shades of --primary.",
          },
          {
            name: "particles",
            type: "number",
            default: "size² × 0.07",
            description: "Particles variant only. Approximate count, capped at 6000.",
          },
          {
            name: "thickness",
            type: "number",
            default: "1",
            description: "Ring: stroke weight. Glass: how strongly it bends and tints the light.",
          },
          { name: "gloss", type: "number", default: "1", description: "Liquid and glass: highlight strength." },
          { name: "blobs", type: "number", default: "5", description: "Liquid: number of blobs, 1 to 8." },
          { name: "turbulence", type: "number", default: "1", description: "Plasma: how strongly the noise warps." },
          { name: "filaments", type: "number", default: "1", description: "Plasma: brightness of the flaring streaks." },
          { name: "grain", type: "number", default: "1", description: "Aura: film grain strength, 0 to 2." },
          { name: "bars", type: "number", default: "56", description: "Bars: number of bars." },
          { name: "density", type: "number", default: "1", description: "Halftone: dot grid density multiplier." },
        ],
      },
      {
        component: "VoiceOrbProvider",
        props: [
          {
            name: "variant",
            type: '"particles" | "ring" | "wave" | "aura" | "bars" | "halftone" | "plasma" | "liquid" | "glass" | "dot"',
            description: "Default variant for every VoiceOrb inside.",
          },
          {
            name: "palette, glow, speed, sensitivity, …",
            type: "same as VoiceOrb",
            description:
              "Any style prop except size becomes the default for every orb inside, so one provider at the root styles the whole app. Props on a VoiceOrb win; classes combine.",
          },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "waveform",
    title: "Waveform",
    description: "Live spectrum bars for microphone input or agent speech.",
    group: "voice",
    files: ["components/voice/waveform.tsx", "hooks/use-audio-level.ts"],
    usage: `import { Waveform } from "@/components/voice/waveform"
import { useAudioLevel } from "@/hooks/use-audio-level"

const mic = useAudioLevel()

<Waveform spectrum={mic.spectrum} active={mic.active} />`,
    api: [
      {
        component: "Waveform",
        props: [
          { name: "spectrum", type: "number[]", description: "One value 0 to 1 per bar." },
          { name: "active", type: "boolean", default: "true", description: "Inactive bars flatten and dim." },
        ],
      },
      {
        component: "useAudioLevel",
        props: [
          { name: "bands", type: "number", default: "24", description: "Number of spectrum bands." },
          {
            name: "returns",
            type: "{ level, spectrum, active, error, start, stop }",
            description: "Call start() from a user gesture.",
          },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "voice-glow",
    title: "Voice Glow",
    description:
      "Light rising from the bottom edge of a voice surface, as if it spills in from outside the screen. It swells with the voice level and breathes while the agent thinks.",
    group: "voice",
    files: ["components/voice/voice-glow.tsx"],
    usage: `import { VoiceGlow } from "@/components/voice/voice-glow"

<div className="relative isolate overflow-hidden rounded-4xl">
  <VoiceGlow state={session.orb} level={session.level} />
  {/* controls */}
</div>`,
    api: [
      {
        component: "VoiceGlow",
        props: [
          { name: "state", type: "VoiceState", default: '"idle"', description: "Same states as the voice orb." },
          { name: "level", type: "number", default: "0", description: "Loudness 0 to 1 of whoever is talking." },
          {
            name: "palette",
            type: '"spectrum" | "iris" | "ember" | "primary" | string[]',
            default: '"spectrum"',
            description: "Colors left to right along the edge. primary follows the theme.",
          },
          { name: "intensity", type: "number", default: "1", description: "Overall brightness, 0 to 1." },
          {
            name: "radius",
            type: "number",
            description: "Corner radius the edge line follows. Defaults to the container's; pass the display radius at the bottom of a phone screen.",
          },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "push-to-talk",
    title: "Push to Talk",
    description:
      "Hold to speak with pointer or the Space key. The ring grows with input level so users know they're heard.",
    group: "voice",
    files: ["components/voice/push-to-talk.tsx"],
    usage: `import { PushToTalk } from "@/components/voice/push-to-talk"

<PushToTalk onPressStart={mic.start} onPressEnd={mic.stop} level={mic.level} />`,
    api: [
      {
        component: "PushToTalk",
        props: [
          { name: "onPressStart", type: "() => void", description: "" },
          { name: "onPressEnd", type: "() => void", description: "Also fires on window blur." },
          { name: "level", type: "number", default: "0", description: "Input loudness 0 to 1." },
          {
            name: "hotkey",
            type: "boolean",
            default: "true",
            description: "Space triggers, except while typing in a field.",
          },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "live-transcript",
    title: "Live Transcript",
    description: "Rolling speech transcript per speaker. Interim text is dimmed until recognition commits it.",
    group: "voice",
    files: ["components/voice/live-transcript.tsx"],
    usage: `import { LiveTranscript } from "@/components/voice/live-transcript"

<LiveTranscript segments={[{ id: "1", speaker: "user", text: "Move my 3pm", final: false }]} />`,
    api: [
      {
        component: "LiveTranscript",
        props: [
          { name: "segments", type: '{ id, speaker: "user" | "agent", text, final }[]', description: "" },
          { name: "agentName", type: "string", default: '"Agent"', description: "Label for agent lines." },
        ],
      },
    ],
    isNew: true,
  },

  {
    slug: "voice-picker",
    title: "Voice Picker",
    description: "Choose a synthetic voice, with a spoken preview for each option.",
    group: "voice",
    files: ["components/voice/voice-picker.tsx"],
    usage: `import { VoicePicker } from "@/components/voice/voice-picker"

<VoicePicker
  voices={[{ id: "aria", name: "Aria", description: "Warm and steady", tags: ["Calm"] }]}
  value={voice}
  onValueChange={setVoice}
  onPreview={(v) => tts.play(v.id)}
  onStopPreview={() => tts.stop()}
/>`,
    api: [
      {
        component: "VoicePicker",
        props: [
          { name: "voices", type: "{ id, name, description?, tags? }[]", description: "" },
          {
            name: "onPreview",
            type: "(voice) => Promise<void> | void",
            description: "Play a sample. The button shows stop until the promise settles.",
          },
          { name: "onStopPreview", type: "() => void", description: "Cut a preview short." },
          { name: "value", type: "string", description: "Controlled voice id. Or use defaultValue." },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "call-controls",
    title: "Call Controls",
    description: "Controls for a realtime voice session: status and timer, mute, interrupt the agent, end the call.",
    group: "voice",
    files: ["components/voice/call-controls.tsx"],
    usage: `import { CallControls, CallEnd, CallInterrupt, CallMute, CallStatus } from "@/components/voice/call-controls"

<CallControls>
  <CallStatus state="connected" startedAt={startedAt} />
  <CallMute onPressedChange={setMuted} />
  <CallInterrupt disabled={!agentSpeaking} onClick={interrupt} />
  <CallEnd onClick={hangUp} />
</CallControls>`,
    api: [
      {
        component: "CallStatus",
        props: [
          { name: "state", type: '"connecting" | "connected" | "reconnecting" | "ended"', description: "" },
          { name: "startedAt", type: "number", description: "Epoch ms. Shows elapsed time while connected." },
        ],
      },
      {
        component: "CallMute",
        props: [
          { name: "pressed", type: "boolean", description: "Muted. Or use defaultPressed with onPressedChange." },
        ],
      },
    ],
    isNew: true,
  },
  // Effects
  {
    slug: "ambient-background",
    title: "Ambient Background",
    description:
      "A soft, moving backdrop for empty chats, voice calls and onboarding: drifting mesh, aurora bands, a spotlight, light rays, waves, or a lit dot or line field, with optional grain. Tinted from the theme's primary color.",
    group: "effects",
    files: ["components/effects/ambient-background.tsx"],
    usage: `import { AmbientBackground } from "@/components/effects/ambient-background"

<div className="relative isolate overflow-hidden">
  <AmbientBackground variant="aurora" intensity={0.6} grain={0.3} />
  {children}
</div>`,
    examples: [{ name: "ambient-background-variants", title: "All variants" }],
    api: [
      {
        component: "AmbientBackground",
        props: [
          {
            name: "variant",
            type: '"mesh" | "aurora" | "spotlight" | "rays" | "waves" | "dots" | "grid"',
            default: '"mesh"',
            description: "The look. All of them are tinted from the theme's primary color.",
          },
          { name: "intensity", type: "number", default: "0.6", description: "Color strength, 0 to 1." },
          {
            name: "speed",
            type: "number",
            default: "1",
            description: "Drift speed. 0 holds still. Always still under prefers-reduced-motion.",
          },
          { name: "grain", type: "number", default: "0", description: "Film grain over the top, 0 to 1." },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "liquid-glass",
    title: "Liquid Glass",
    description:
      "A see-through surface for controls that float over content: it blurs and tints the backdrop, lights its rim, and in Chromium bends the backdrop at the edges like a lens.",
    group: "effects",
    files: ["components/effects/liquid-glass.tsx"],
    usage: `import { LiquidGlass } from "@/components/effects/liquid-glass"

<LiquidGlass className="flex items-center gap-1 rounded-full p-1.5">
  {/* controls */}
</LiquidGlass>`,
    api: [
      {
        component: "LiquidGlass",
        props: [
          { name: "refraction", type: "number", default: "24", description: "How far the edge bends the backdrop, in px. 0 turns it off. Capped at 0.9 × bezel so the rim squeezes rather than mirrors." },
          { name: "bezel", type: "number", default: "24", description: "Width of the curved rim that bends light, in px." },
          { name: "blur", type: "number", default: "6", description: "Backdrop blur in px. Doubled where refraction isn't supported." },
        ],
      },
    ],
    isNew: true,
  },
  {
    slug: "border-beam",
    title: "Border Beam",
    description:
      "A short beam of light that travels around a surface's border. For the one card or input that should draw the eye, or an agent that is working.",
    group: "effects",
    files: ["components/pro/border-beam.tsx"],
    usage: `import { BorderBeam } from "@/components/pro/border-beam"

<div className="relative rounded-xl border p-6">
  Agent is working
  <BorderBeam />
</div>`,
    api: [
      {
        component: "BorderBeam",
        props: [
          { name: "duration", type: "number", default: "6", description: "Seconds for one lap." },
          { name: "length", type: "number", default: "0.2", description: "Share of the border the beam covers, 0 to 1." },
          { name: "width", type: "number", default: "1", description: "Border thickness in pixels." },
          { name: "colorFrom", type: "string", default: '"var(--primary)"', description: "Color at the beam's head." },
          { name: "colorTo", type: "string", description: "Color the tail fades through. Defaults to a translucent primary." },
          { name: "reverse", type: "boolean", default: "false", description: "Travel counterclockwise." },
          { name: "delay", type: "number", default: "0", description: "Seconds before the first lap. Offset two beams to chase each other." },
        ],
      },
    ],
    isNew: true,
    pro: true,
  },
  {
    slug: "nav-sidebar",
    title: "Nav Sidebar",
    description:
      "App navigation beside the page: docked, floating or inset. Collapses to a rail of icons or slides out, can peek open on hover, and becomes an overlay on narrow layouts.",
    group: "foundations",
    files: ["components/navigation/nav-sidebar.tsx"],
    usage: `import {
  NavSidebar,
  NavSidebarContent,
  NavSidebarGroup,
  NavSidebarInset,
  NavSidebarItem,
  NavSidebarLayout,
  NavSidebarTrigger,
} from "@/components/navigation/nav-sidebar"

<NavSidebarLayout className="h-dvh">
  <NavSidebar collapse="icons">
    <NavSidebarContent>
      <NavSidebarGroup>
        <NavSidebarItem render={<Link href="/inbox" />} icon={<InboxIcon />} active badge={4}>
          Inbox
        </NavSidebarItem>
      </NavSidebarGroup>
    </NavSidebarContent>
  </NavSidebar>
  <NavSidebarInset>
    <header>
      <NavSidebarTrigger />
    </header>
    {children}
  </NavSidebarInset>
</NavSidebarLayout>`,
    examples: [
      { name: "nav-sidebar-floating", title: "Floating, peeks open on hover" },
      { name: "nav-sidebar-inset", title: "Inset, slides out" },
    ],
    api: [
      {
        component: "NavSidebarLayout",
        props: [
          { name: "open", type: "boolean", description: "Controlled expanded state. Or defaultOpen with onOpenChange." },
          { name: "defaultOpen", type: "boolean", default: "true", description: "Starting state when uncontrolled." },
          { name: "onOpenChange", type: "(open: boolean) => void", description: "Called when it expands or collapses." },
          { name: "shortcut", type: "string | false", default: '"b"', description: "Key that toggles it with ⌘ or Ctrl." },
          {
            name: "breakpoint",
            type: "number",
            default: "768",
            description: "Layout width in px below which the sidebar becomes an overlay with a scrim.",
          },
        ],
      },
      {
        component: "NavSidebar",
        props: [
          { name: "side", type: '"left" | "right"', default: '"left"', description: "" },
          {
            name: "variant",
            type: '"docked" | "floating" | "inset"',
            default: '"docked"',
            description: "Docked runs full height on the edge; floating is an inset card; inset puts the page in a card.",
          },
          {
            name: "collapse",
            type: '"icons" | "offcanvas" | "none"',
            default: '"icons"',
            description: "Collapsed, it shrinks to a rail of icons, slides fully out, or never collapses.",
          },
          {
            name: "expandOnHover",
            type: "boolean",
            default: "false",
            description: "With icons: hovering the rail opens it over the page until the pointer leaves.",
          },
          { name: "surface", type: '"sidebar" | "background" | "glass"', default: '"sidebar"', description: "" },
          { name: "width", type: "number", default: "256", description: "Expanded width in px." },
          { name: "railWidth", type: "number", default: "56", description: "Collapsed width in px, with icons." },
          {
            name: "indicator",
            type: '"fill" | "bar" | "text"',
            default: '"fill"',
            description: "How the current page stands out. Fill and bar slide between items.",
          },
          { name: "density", type: '"compact" | "comfortable"', default: '"comfortable"', description: "" },
          { name: "motion", type: '"spring" | "tween"', default: '"spring"', description: "" },
        ],
      },
      {
        component: "NavSidebarItem",
        props: [
          { name: "icon", type: "ReactNode", description: "Shown alone on the rail." },
          { name: "active", type: "boolean", description: "The current page." },
          { name: "badge", type: "ReactNode", description: "A count at the end. A dot on the rail." },
          { name: "href", type: "string", description: "Renders a plain link. Without it, a button." },
          { name: "render", type: "ReactElement", description: "Your router's link, e.g. <Link href=… />." },
        ],
      },
      {
        component: "NavSidebarTrigger",
        props: [
          {
            name: "onlyWhenHidden",
            type: "boolean",
            default: "false",
            description: "Render only while the sidebar is out of view. Use it in the page when your main trigger is in the sidebar.",
          },
        ],
      },
    ],
    isNew: true,
  },
  // Primitives
  ...(
    [
      ["avatar", "Avatar", "An image with a text fallback for users and agents."],
      ["badge", "Badge", "A small status label."],
      ["button", "Button", "A button or a component that looks like a button."],
      ["card", "Card", "A container for grouped content."],
      ["collapsible", "Collapsible", "Shows and hides a panel."],
      ["dialog", "Dialog", "A modal window over the page."],
      ["input", "Input", "A single-line text field."],
      ["kbd", "Kbd", "A keyboard key or shortcut."],
      ["dropdown-menu", "Menu", "A list of actions in a dropdown."],
      ["popover", "Popover", "A floating panel anchored to a trigger."],
      ["scroll-area", "Scroll Area", "A scroll container with styled scrollbars."],
      ["select", "Select", "Pick one value from a list."],
      ["separator", "Separator", "A visual divider."],
      ["sheet", "Sheet", "A panel that slides in from an edge. Can render inside a container, non-modal."],
      ["skeleton", "Skeleton", "A placeholder while content loads."],
      ["tabs", "Tabs", "Switch between related views."],
      ["textarea", "Textarea", "A multi-line text field that grows with content."],
      ["sonner", "Toast", "Brief notifications, via Sonner."],
      ["accordion", "Accordion", "Stacked sections that expand one or several at a time."],
      ["alert", "Alert", "A callout for status or warnings, inline with content."],
      ["alert-dialog", "Alert Dialog", "A modal that interrupts to confirm a destructive action."],
      ["breadcrumb", "Breadcrumb", "Where you are in a hierarchy, with links back up."],
      ["checkbox", "Checkbox", "An on/off choice, usually in a list of settings."],
      ["combobox", "Combobox", "A text input that filters a list of options as you type."],
      ["command", "Command", "A searchable command palette with groups and shortcuts."],
      ["context-menu", "Context Menu", "Actions on right-click or long press."],
      ["drawer", "Drawer", "A panel that slides up from the bottom and can be swiped away."],
      ["empty", "Empty", "A placeholder for empty states, with a next step."],
      ["field", "Field", "Label, control, description and error, laid out consistently."],
      ["hover-card", "Hover Card", "A rich preview when hovering a link or mention."],
      ["input-group", "Input Group", "An input with icons, text or buttons attached."],
      ["input-otp", "Input OTP", "One-time code entry, one character per slot."],
      ["label", "Label", "Accessible text for a form control."],
      ["menubar", "Menubar", "A desktop-style bar of menus."],
      ["pagination", "Pagination", "Move between pages of results."],
      ["progress", "Progress", "Completion of a known-length task."],
      ["radio-group", "Radio Group", "Pick exactly one of a few options."],
      ["slider", "Slider", "Choose a value within a range."],
      ["spinner", "Spinner", "Indeterminate loading indicator."],
      ["switch", "Switch", "Turn a setting on or off, taking effect immediately."],
      ["table", "Table", "Rows and columns of structured data."],
      ["toggle", "Toggle", "A button that stays pressed."],
      ["toggle-group", "Toggle Group", "A set of toggles, single or multiple choice."],
      [
        "calendar",
        "Calendar",
        "A month grid for picking a date or range.",
        [{ name: "date-picker", title: "Date picker" }],
      ],
      ["carousel", "Carousel", "Swipe or step through a row of cards."],
      ["form", "Form", "Consistent form layout with native validation, built on Base UI Form."],
      ["meter", "Meter", "A measurement within a known range, like quota used."],
      ["navigation-menu", "Navigation Menu", "Top-level site navigation with rich dropdowns."],
      ["number-field", "Number Field", "A numeric input with steppers, arrow keys and drag-to-scrub."],
      ["resizable", "Resizable", "Panels the user can resize by dragging the divider."],
      ["toolbar", "Toolbar", "A row of controls with arrow-key navigation between them."],
      ["tooltip", "Tooltip", "A label on hover or focus."],
    ] as [string, string, string, { name: string; title: string }[]?][]
  ).map(([slug, title, description, examples]): ComponentDoc => ({
    slug,
    title,
    description,
    group: "foundations",
    files: [`components/ui/${slug}.tsx`],
    usage: "",
    examples,
  })),
]

export const componentBySlug = Object.fromEntries(components.map((c) => [c.slug, c]))

export type NavItem = { title: string; href: string; isNew?: boolean; isPro?: boolean }
export type NavGroup = { title: string; items: NavItem[] }

/** Where a component is documented: its own page, or a section of its parent's. */
export const docHref = (c: ComponentDoc) =>
  c.parent ? `/docs/components/${c.parent.slug}#${c.parent.section}` : `/docs/components/${c.slug}`

export const addonsOf = (slug: string) => components.filter((c) => c.parent?.slug === slug)

const toNav = (group: ComponentDoc["group"]) =>
  components
    .filter((c) => c.group === group && !c.parent)
    .sort((a, b) => a.title.localeCompare(b.title))
    .map((c) => ({ title: c.title, href: `/docs/components/${c.slug}`, isNew: c.isNew, isPro: c.pro }))

export const nav: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { title: "Introduction", href: "/docs" },
      { title: "Get Started", href: "/docs/get-started" },
      { title: "Styling", href: "/docs/styling" },
      { title: "Motion", href: "/docs/motion" },
      { title: "Icons", href: "/docs/icons" },
      { title: "Roadmap", href: "/docs/roadmap" },
      { title: "Changelog", href: "/docs/changelog" },
      { title: "Contributing", href: "/docs/contributing" },
    ],
  },
  { title: "Agent", items: toNav("ai") },
  { title: "Voice", items: toNav("voice") },
  { title: "Effects", items: toNav("effects") },
  // The primitives live on one page, so the nav stays about agents and voice.
  { title: "Foundations", items: [{ title: "Primitives", href: "/docs/foundations" }] },
]

export const flatNav = nav.flatMap((g) => g.items)
