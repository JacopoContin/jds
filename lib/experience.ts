import type { MessageStyle } from "@/components/ai/message"
import { render, type Node } from "@/components/studio/jsx"
import { site } from "@/lib/site"
import { bool, oneOf, writeDesign, type Design } from "@/lib/studio-design"
import { fontSnippet, themeItem, themeToken, type ThemeChoice } from "@/lib/theme"

/**
 * What "Build an experience" makes: the choices, the files they turn into, and one registry item
 * that installs it all. Shared by the Studio and the /r/experience route.
 */

export type Surface = "chat" | "panel" | "voice"

export type Experience = {
  surface: Surface
  // Parts
  attach: boolean
  mic: boolean
  model: boolean
  tools: boolean
  bubbles: NonNullable<MessageStyle["bubbles"]>
  density: NonNullable<MessageStyle["density"]>
  panelVariant: "docked" | "floating"
  panelSurface: "card" | "glass"
  voiceLayout: "split" | "focus"
  captions: "line" | "transcript" | "off"
  backdrop: "none" | "glow"
  // Behaviour
  voice: boolean
  commandBar: boolean
}

export const experienceDefaults: Experience = {
  surface: "panel",
  attach: true,
  mic: true,
  model: false,
  tools: false,
  bubbles: "user",
  density: "comfortable",
  panelVariant: "floating",
  panelSurface: "card",
  voiceLayout: "focus",
  captions: "transcript",
  backdrop: "glow",
  voice: true,
  commandBar: true,
}

export const experienceDesign: Design<Experience> = {
  defaults: experienceDefaults,
  fields: {
    surface: oneOf("chat", "panel", "voice"),
    attach: bool,
    mic: bool,
    model: bool,
    tools: bool,
    bubbles: oneOf("user", "all", "none"),
    density: oneOf("comfortable", "compact"),
    panelVariant: oneOf("docked", "floating"),
    panelSurface: oneOf("card", "glass"),
    voiceLayout: oneOf("split", "focus"),
    captions: oneOf("line", "transcript", "off"),
    backdrop: oneOf("none", "glow"),
    voice: bool,
    commandBar: bool,
  },
}

export const surfaces: { value: Surface; title: string; body: string; recipe: string }[] = [
  { value: "chat", title: "Chat app", body: "A full-page chat with conversations and a composer.", recipe: "chat-app" },
  { value: "panel", title: "Side panel copilot", body: "An agent panel over your existing app.", recipe: "agent-side-panel" },
  { value: "voice", title: "Voice agent", body: "A call screen with the orb, captions and controls.", recipe: "voice-agent" },
]

export const models = [
  { id: "sonnet", name: "Claude Sonnet 5.5", description: "Everyday tasks" },
  { id: "opus", name: "Claude Opus 5.5", description: "Hardest problems" },
]

export const toolOptions = [
  { id: "web", label: "Web search" },
  { id: "research", label: "Deep research" },
  { id: "think", label: "Think" },
]

export const usesComposer = (c: Experience) => c.surface !== "voice"
export const hasCommandBar = (c: Experience) => c.commandBar && c.surface !== "voice"
export const usesConversation = (c: Experience) => c.surface !== "voice"

/* ---------- Code generation ---------- */

function composerNode(c: Experience): Node {
  const tools: Node[] = []
  if (c.attach) tools.push("<PromptInputAttachButton />")
  if (c.tools) tools.push("<PromptInputOptionMenu options={tools} value={enabled} onValueChange={setEnabled} />")
  const actions: Node[] = []
  if (c.model) actions.push("<ModelPicker models={models} value={model} onValueChange={setModel} />")
  if (c.mic) actions.push("<PromptInputMic />")
  if (c.surface === "panel" && c.voice) actions.push("<AgentPanelVoiceButton />")
  actions.push("<PromptInputSubmit onStop={stop} />")
  return {
    tag: "PromptInput",
    props: ["status={status}", "onSubmit={({ text, files }) => sendMessage({ text, files })}"],
    children: [
      "<PromptInputTextarea />",
      {
        tag: "PromptInputToolbar",
        children: [
          tools.length ? { tag: "PromptInputTools", children: tools } : "<PromptInputTools />",
          actions.length > 1 ? { tag: "div", props: ['className="flex min-w-0 items-center gap-1"'], children: actions } : actions[0],
        ],
      },
    ],
  }
}

/** The composer as a render prop, indented to sit inside a recipe's props. */
function composerProp(c: Experience, depth: number) {
  const body = render(composerNode(c), depth + 1)
  const pad = "  ".repeat(depth)
  return `composer={({ status, sendMessage, stop }) => (\n${body}\n${pad})}`
}

function surfaceCode(c: Experience) {
  if (c.surface === "voice") {
    const props = ["session={session}"]
    if (c.voiceLayout !== "split") props.push(`layout="${c.voiceLayout}"`)
    if (c.captions !== "line") props.push(`captions="${c.captions}"`)
    if (c.backdrop !== "none") props.push(`backdrop="${c.backdrop}"`)
    return `"use client"

import { useSimulatedVoiceAgent } from "@/components/voice-agent/session"
import { VoiceAgent } from "@/components/voice-agent/voice-agent"

export default function VoicePage() {
  // Swap for a hook that returns a VoiceAgentSession from your realtime provider.
  const session = useSimulatedVoiceAgent()
  return (
${render({ tag: "VoiceAgent", props: [...props, 'className="h-svh rounded-none border-0"'] }, 2)}
  )
}`
  }
  if (c.surface === "chat") {
    return `"use client"

${c.tools || c.model ? 'import * as React from "react"\n' : ""}import ChatApp from "@/components/chat-app/chat-app"
${composerImports(c)}
${composerData(c)}
export default function ChatPage() {
${composerState(c)}  return (
    <ChatApp
      className="h-svh rounded-none border-0"
      ${composerProp(c, 3)}
    />
  )
}`
  }
  const panel: string[] = []
  if (c.panelVariant !== "docked") panel.push(`variant: "${c.panelVariant}"`)
  if (c.panelSurface !== "card") panel.push(`surface: "${c.panelSurface}"`)
  return `"use client"

import * as React from "react"
import { AgentSidePanel } from "@/components/agent-side-panel/agent-side-panel"
import { useSimulatedPanel } from "@/components/agent-side-panel/session"
${composerImports(c)}${c.commandBar ? '\nimport { AppCommandBar } from "./app-command-bar"' : ""}
import { Button } from "@/components/ui/button"
${composerData(c)}
/** The agent panel over every page of your app. */
export function AppAgent({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false)
${composerState(c)}  // Sample replies. For a real model, install @jds/agent-side-panel-ai-sdk and use useAiSdkPanel()${c.voice ? ";\n  // add voice from your realtime provider" : ""}.
  const ${c.voice ? "session" : "{ chat }"} = useSimulatedPanel()
  return (
    <>
      {children}
      {!open && (
        <Button className="fixed right-4 bottom-4 z-40" onClick={() => setOpen(true)}>
          Ask agent
        </Button>
      )}
      <AgentSidePanel
        session={${c.voice ? "session" : "{ chat }"}}
        open={open}
        onOpenChange={setOpen}${panel.length ? `\n        panel={{ ${panel.join(", ")} }}` : ""}
        ${composerProp(c, 4)}
      />${
        c.commandBar
          ? `
      <AppCommandBar
        onAsk={(question) => {
          setOpen(true)
          ${c.voice ? "session.chat" : "chat"}.sendMessage({ text: question })
        }}
      />`
          : ""
      }
    </>
  )
}`
}

/** The sample lists the composer's menus read, so the export runs before you add your own. */
function composerData(c: Experience) {
  const lists: string[] = []
  if (c.tools) lists.push(`const tools = [\n${toolOptions.map((t) => `  { id: "${t.id}", label: "${t.label}" },`).join("\n")}\n]`)
  if (c.model)
    lists.push(
      `const models = [\n${models.map((m) => `  { id: "${m.id}", name: "${m.name}", description: "${m.description}" },`).join("\n")}\n]`,
    )
  return lists.length ? `\n${lists.join("\n\n")}\n` : ""
}

function composerState(c: Experience) {
  const lines: string[] = []
  if (c.tools) lines.push(`  const [enabled, setEnabled] = React.useState(["${toolOptions[0].id}"])\n`)
  if (c.model) lines.push(`  const [model, setModel] = React.useState("${models[0].id}")\n`)
  return lines.join("")
}

/** An import line, wrapped one name per line past 100 columns, the way Prettier would. */
function importLine(names: string[], from: string) {
  const line = `import { ${names.join(", ")} } from "${from}"`
  return line.length <= 100 ? line : `import {\n  ${names.join(",\n  ")},\n} from "${from}"`
}

function composerImports(c: Experience) {
  const parts = ["PromptInput", "PromptInputSubmit", "PromptInputTextarea", "PromptInputToolbar", "PromptInputTools"]
  if (c.attach) parts.push("PromptInputAttachButton")
  const lines = [importLine(parts.sort(), "@/components/ai/prompt-input")]
  if (c.mic) lines.push('import { PromptInputMic } from "@/components/ai/prompt-input-mic"')
  if (c.tools) lines.push('import { PromptInputOptionMenu } from "@/components/ai/prompt-input-option-menu"')
  if (c.model) lines.push('import { ModelPicker } from "@/components/ai/model-picker"')
  if (c.surface === "panel" && c.voice) lines.push('import { AgentPanelVoiceButton } from "@/components/ai/agent-panel"')
  return lines.join("\n")
}

/** The orb, message style and anything that sits over every page, as one wrapper for the root layout. */
function providersCode(c: Experience, t: ThemeChoice) {
  const style: string[] = []
  if (usesConversation(c)) {
    if (c.bubbles !== "user") style.push(`bubbles="${c.bubbles}"`)
    if (c.density !== "comfortable") style.push(`density="${c.density}"`)
  }
  const bar = hasCommandBar(c) && c.surface === "chat"
  const imports = ['import { VoiceOrbProvider } from "@/components/voice/voice-orb"']
  if (style.length) imports.unshift('import { MessageStyleProvider } from "@/components/ai/message"')
  if (c.surface === "panel") imports.push('import { AppAgent } from "./app-agent"')
  if (bar) imports.push('import { AppCommandBar } from "./app-command-bar"')
  let inner: Node[] = ["{children}"]
  if (bar) inner.push("<AppCommandBar />")
  if (c.surface === "panel") inner = [{ tag: "AppAgent", children: inner }]
  if (style.length) inner = [{ tag: "MessageStyleProvider", props: style, children: inner }]
  return `${imports.join("\n")}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
${render({ tag: "VoiceOrbProvider", props: [`variant="${t.orb}"`], children: inner }, 2)}
  )
}`
}

/** The one edit that's yours to make: the root layout already exists, so an install never touches it. */
export function layoutCode(t: ThemeChoice) {
  const [fontImport, fontLoader] = fontSnippet(t)?.split("\n\n") ?? []
  return `// app/layout.tsx: wrap your children in AppProviders
${fontImport ? `${fontImport}\n` : ""}import { AppProviders } from "@/components/app/app-providers"
import "./globals.css"
${fontLoader ? `\n${fontLoader}\n` : ""}
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en"${fontLoader ? " className={sans.variable}" : ""}>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  )
}`
}

/** With a side panel, asking opens the panel. In a chat app the answer shows in the bar. */
function commandBarCode(c: Experience) {
  const panel = c.surface === "panel"
  const parts = ["CommandBar", "CommandBarAsk", "CommandBarDialog", "CommandBarFooter", "CommandBarInput", "CommandBarList"]
  if (!panel) parts.push("CommandBarAnswer")
  return `"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
${importLine(parts.sort(), "@/components/ai/command-bar")}
import { CommandGroup, CommandItem } from "@/components/ui/command"

/** ⌘K anywhere to run a command or ask the agent. */
export function AppCommandBar(${panel ? "{ onAsk }: { onAsk: (question: string) => void }" : ""}) {
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
${panel ? "" : `  const [answer, setAnswer] = React.useState("")
  // Swap for your agent, and stream its reply into answer.
  const ask = (question: string) => setAnswer(\`Sample answer to: \${question}\`)
`}  return (
    <CommandBarDialog open={open} onOpenChange={setOpen}>
      <CommandBar
        onAsk={${panel ? `(question) => {
          setOpen(false)
          onAsk(question)
        }` : "ask"}}
      >
        <CommandBarInput />
        <CommandBarList>
          <CommandBarAsk />
          <CommandGroup heading="Actions">
            <CommandItem
              onSelect={() => {
                setOpen(false)
                router.push("/")
              }}
            >
              Go home
            </CommandItem>
          </CommandGroup>
        </CommandBarList>
${panel ? "" : "        <CommandBarAnswer>{answer}</CommandBarAnswer>\n"}        <CommandBarFooter />
      </CommandBar>
    </CommandBarDialog>
  )
}`
}

/** The generated files, at the paths they install to. */
export function experienceFiles(c: Experience, t: ThemeChoice) {
  const files = [{ path: "components/app/app-providers.tsx", code: providersCode(c, t) }]
  if (c.surface === "panel") files.push({ path: "components/app/app-agent.tsx", code: surfaceCode(c) })
  else files.push({ path: `app/${c.surface}/page.tsx`, code: surfaceCode(c) })
  if (hasCommandBar(c)) files.push({ path: "components/app/app-command-bar.tsx", code: commandBarCode(c) })
  return files
}

function experienceItems(c: Experience) {
  const items = [surfaces.find((s) => s.value === c.surface)!.recipe, "voice-orb"]
  if (usesComposer(c)) {
    items.push("button", "message", "prompt-input")
    if (c.mic) items.push("prompt-input-mic")
    if (c.tools) items.push("prompt-input-option-menu")
    if (c.model) items.push("model-picker")
  }
  if (c.surface === "panel" && c.voice) items.push("agent-panel")
  if (hasCommandBar(c)) items.push("command", "command-bar")
  return items.map((i) => `${site.namespace}/${i}`)
}

type StyleItem = { css?: object; dependencies?: string[]; registryDependencies?: string[]; cssVars: { theme?: object; light: object; dark: object } }

/**
 * Everything someone designed as one registry item. It carries the style itself, with the theme
 * already on top: as a dependency, the style would be written last and undo the theme.
 */
export function experienceItem(c: Experience, t: ThemeChoice, style: StyleItem) {
  const theme = themeItem(t)
  return {
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    name: "experience",
    // A style, not a block: shadcn only replaces existing theme variables for styles and themes.
    type: "registry:style",
    title: surfaces.find((s) => s.value === c.surface)!.title,
    description: `${surfaces.find((s) => s.value === c.surface)!.body} ${theme.description}`,
    dependencies: style.dependencies,
    registryDependencies: [...(style.registryDependencies ?? []), ...experienceItems(c)],
    cssVars: {
      theme: style.cssVars.theme,
      light: { ...style.cssVars.light, ...theme.cssVars.light },
      dark: { ...style.cssVars.dark, ...theme.cssVars.dark },
    },
    css: style.css,
    files: experienceFiles(c, t).map(({ path, code }) => ({
      path,
      content: `${code}\n`,
      type: path.startsWith("app/") ? "registry:page" : "registry:component",
      target: path,
    })),
  }
}

/** The design as query params: what a shared link and the install address both carry. */
export function experienceUrl(c: Experience, t: ThemeChoice) {
  const params = writeDesign(experienceDesign, c)
  params.set("theme", themeToken(t))
  return `${site.url}/r/experience?${params}`
}

export const experienceInstall = (c: Experience, t: ThemeChoice) => `npx shadcn@latest add "${experienceUrl(c, t)}"`
