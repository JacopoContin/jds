"use client"

import * as React from "react"
import { cn } from "cn"

import {
  CommandBar,
  CommandBarAsk,
  CommandBarFooter,
  CommandBarInput,
  CommandBarList,
} from "@/components/ai/command-bar"
import { MessageStyleProvider } from "@/components/ai/message"
import { ModelPicker } from "@/components/ai/model-picker"
import {
  PromptInput,
  PromptInputAttachButton,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputToolbar,
  PromptInputTools,
  type ChatStatus,
} from "@/components/ai/prompt-input"
import { PromptInputMic } from "@/components/ai/prompt-input-mic"
import { PromptInputOptionMenu } from "@/components/ai/prompt-input-option-menu"
import { AgentPanelVoiceButton } from "@/components/ai/agent-panel"
import {
  bases,
  baseSwatch,
  orbs,
  primaries,
  primarySwatch,
  radii,
  surfaces as lighting,
  Swatches,
} from "@/components/docs/color-picker"
import { useSiteSettings } from "@/components/docs/site-settings"
import { domSettings, useThemeState } from "@/components/docs/theme-state"
import { ControlGroup, Segmented, Toggle } from "@/components/studio/controls"
import { studioMarkdown } from "@/components/studio/markdown"
import { StudioHeader } from "@/components/studio/studio-header"
import { useDesign } from "@/components/studio/use-design"
import { StudioCode } from "@/components/studio/studio-code"
import { Button } from "@/components/ui/button"
import { CommandGroup, CommandItem } from "@/components/ui/command"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { VoiceOrbVariant } from "@/components/voice/voice-orb"
import { AddIcon, ChartIcon, ReasoningIcon, ResearchIcon, SparkleIcon, WebSearchIcon } from "@/lib/icons"
import {
  experienceDefaults,
  experienceDesign,
  experienceFiles,
  experienceInstall,
  hasCommandBar,
  layoutCode,
  models,
  surfaces,
  toolOptions as tools,
  usesComposer,
  usesConversation,
  type Experience as Config,
} from "@/lib/experience"
import { parseThemeToken, themeToken, type ThemeChoice } from "@/lib/theme"
import ChatApp from "@/recipes/chat-app/chat-app"
import { AgentSidePanel } from "@/recipes/agent-side-panel/agent-side-panel"
import { useSimulatedPanel } from "@/recipes/agent-side-panel/session"
import { useSimulatedVoiceAgent } from "@/recipes/voice-agent/session"
import { VoiceAgent } from "@/recipes/voice-agent/voice-agent"

const toolIcons: Record<string, React.ReactNode> = { web: <WebSearchIcon />, research: <ResearchIcon />, think: <ReasoningIcon /> }
const toolOptions = tools.map((t) => ({ ...t, icon: toolIcons[t.id] }))

/** What a first-time visitor sees, before they pick anything. */
const siteTheme = themeToken({
  color: domSettings.color.fallback,
  base: domSettings.base.fallback,
  radius: domSettings.radius.fallback,
  font: domSettings.font.fallback,
  surface: domSettings.surface.fallback,
  orb: "particles",
})

/** The install, then the one line that's yours to add. */
const oneInstall = (c: Config, t: ThemeChoice) => `# Install\n${experienceInstall(c, t)}\n\n${layoutCode(t)}`

const everyFile = (c: Config, t: ThemeChoice) =>
  [oneInstall(c, t), ...experienceFiles(c, t).map((f) => `// ${f.path}\n${f.code}`)].join("\n\n")

function generateMarkdown(c: Config, t: ThemeChoice) {
  const surface = surfaces.find((s) => s.value === c.surface)!
  const choices: [string, string][] = [
    ["Surface", `${surface.title}: ${surface.body}`],
    ["Theme", `primary ${t.color}, base ${t.base}, radius ${t.radius}rem, font ${t.font}, ${t.surface} surfaces, ${t.orb} orb`],
  ]
  if (usesComposer(c))
    choices.push([
      "Composer",
      [c.attach && "attachments", c.tools && "tools menu", c.model && "model picker", c.mic && "dictation"].filter(Boolean).join(", ") ||
        "text only",
    ])
  if (usesConversation(c)) choices.push(["Messages", `bubbles: ${c.bubbles}, density: ${c.density}`])
  if (c.surface === "panel") choices.push(["Panel", `${c.panelVariant}, ${c.panelSurface} surface`], ["Voice mode", c.voice ? "on" : "off"])
  if (c.surface === "voice") choices.push(["Call screen", `${c.voiceLayout} layout, ${c.captions} captions, ${c.backdrop} backdrop`])
  if (c.surface !== "voice") choices.push(["⌘K command bar", c.commandBar ? "on" : "off"])
  return studioMarkdown({
    title: `${surface.title} with JDS`,
    intro: "A complete agent experience assembled from JDS: the theme, the components, and the files that put them together.",
    choices,
    install: experienceInstall(c, t),
    placement: [
      "Run the install once: it adds the theme, every component and the files below.",
      "Wrap the root layout's children in AppProviders. That's the only edit by hand.",
      c.surface === "panel"
        ? "Move the panel's Ask agent button in components/app/app-agent.tsx wherever suits your app."
        : `Open /${c.surface} to see it.`,
      "Swap the simulated session for your backend: useChat for chat, your realtime provider for voice.",
    ],
    code: everyFile(c, t),
  })
}

/* ---------- Preview ---------- */

function Composer({ c, status, sendMessage, stop }: { c: Config; status: ChatStatus; sendMessage: (m: { text: string }) => void; stop: () => void }) {
  return (
    <PromptInput status={status} onSubmit={({ text }) => sendMessage({ text })}>
      <PromptInputTextarea />
      <PromptInputToolbar>
        <PromptInputTools>
          {c.attach && <PromptInputAttachButton />}
          {c.tools && <PromptInputOptionMenu options={toolOptions} defaultValue={["web"]} />}
        </PromptInputTools>
        <div className="flex min-w-0 items-center gap-1">
          {c.model && <ModelPicker models={models} defaultValue="sonnet" />}
          {c.mic && <PromptInputMic />}
          {c.surface === "panel" && c.voice && <AgentPanelVoiceButton />}
          <PromptInputSubmit onStop={stop} />
        </div>
      </PromptInputToolbar>
    </PromptInput>
  )
}

function CommandOverlay({ onClose }: { onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-50 flex justify-center bg-background/60 px-6 pt-[10%] backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <CommandBar onKeyDown={(e) => e.key === "Escape" && onClose()}>
          <CommandBarInput autoFocus />
          <CommandBarList>
            <CommandBarAsk />
            <CommandGroup heading="Actions">
              <CommandItem>
                <SparkleIcon />
                Summarize this page
              </CommandItem>
              <CommandItem>
                <AddIcon />
                New invoice
              </CommandItem>
              <CommandItem>
                <ChartIcon />
                Open revenue report
              </CommandItem>
            </CommandGroup>
          </CommandBarList>
          <CommandBarFooter />
        </CommandBar>
      </div>
    </div>
  )
}

function PanelSurface({ c }: { c: Config }) {
  const session = useSimulatedPanel()
  const [open, setOpen] = React.useState(true)
  return (
    <>
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-6">
        <div className="flex items-center gap-3">
          <h3 className="text-lg font-semibold">Orders</h3>
          <span className="text-sm text-muted-foreground">128</span>
          {!open && (
            <Button size="sm" className="ml-auto" onClick={() => setOpen(true)}>
              <SparkleIcon />
              Ask agent
            </Button>
          )}
        </div>
        <div className="flex flex-col divide-y rounded-xl border">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="flex items-center gap-4 px-4 py-3">
              <Skeleton className="h-3 w-12" />
              <Skeleton className="h-3 flex-1" />
              <Skeleton className="h-3 w-16" />
            </div>
          ))}
        </div>
      </div>
      <AgentSidePanel
        session={c.voice ? session : { chat: session.chat }}
        open={open}
        onOpenChange={setOpen}
        panel={{ contained: true, variant: c.panelVariant, surface: c.panelSurface, width: 384 }}
        context="Orders · 128 rows"
        composer={(api) => <Composer c={c} {...api} />}
      />
    </>
  )
}

function VoiceSurface({ c }: { c: Config }) {
  const session = useSimulatedVoiceAgent()
  return (
    <VoiceAgent
      session={session}
      layout={c.voiceLayout}
      captions={c.captions}
      backdrop={c.backdrop}
      subtitle="Calendar and email assistant"
      className="h-full rounded-none border-0 md:h-full"
    />
  )
}

function AppPreview({ c }: { c: Config }) {
  const [command, setCommand] = React.useState(false)
  return (
    <MessageStyleProvider bubbles={c.bubbles} density={c.density}>
      {/* transform-gpu contains the panel's fixed positioning inside the preview. */}
      <div className="relative flex min-h-0 flex-1 transform-gpu overflow-hidden">
        {c.surface === "chat" && (
          <div className="flex min-h-0 flex-1">
            <ChatApp className="h-full rounded-none border-0" composer={(api) => <Composer c={c} {...api} />} />
          </div>
        )}
        {c.surface === "panel" && <PanelSurface c={c} />}
        {c.surface === "voice" && <VoiceSurface c={c} />}
        {hasCommandBar(c) && !command && (
          <button
            type="button"
            onClick={() => setCommand(true)}
            className="absolute bottom-4 left-4 z-40 flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs text-muted-foreground shadow-md transition-colors hover:text-foreground"
          >
            <SparkleIcon className="size-3.5" />
            Search or ask
            <kbd className="font-mono">⌘K</kbd>
          </button>
        )}
        {command && <CommandOverlay onClose={() => setCommand(false)} />}
      </div>
    </MessageStyleProvider>
  )
}

/* ---------- Builder ---------- */

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <ControlGroup title={`${n}. ${title}`}>
      {children}
    </ControlGroup>
  )
}

export function ExperienceBuilder() {
  const theme = useThemeState()
  const { orb, setOrb, previewOrb } = useSiteSettings()
  const { color, base, radius, font, surface } = theme.values
  const choice: ThemeChoice = { color, base, radius, font, surface, orb }
  const token = themeToken(choice)
  const { c, setC, share } = useDesign(experienceDesign, {
    params: { theme: token },
    changed: token !== siteTheme,
    // A link shows its own theme here without replacing the one the visitor saved.
    read: (params) => {
      const linked = parseThemeToken(params.get("theme"))
      if (!linked) return
      const { orb: linkedOrb, ...look } = linked
      theme.preview(look)
      previewOrb(linkedOrb)
    },
  })
  const { restore } = theme
  React.useEffect(
    () => () => {
      restore()
      previewOrb(null)
    },
    [restore, previewOrb],
  )
  const set =
    <K extends keyof Config>(key: K) =>
    (value: Config[K]) =>
      setC((prev) => ({ ...prev, [key]: value }))

  return (
    <div className="grid min-h-0 flex-1 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <aside className="flex flex-col gap-5 overflow-y-auto border-b p-5 lg:h-[calc(100svh-3.5rem-1px)] lg:border-r lg:border-b-0">
        <StudioHeader title="Build an experience" share={share} onReset={() => setC(experienceDefaults)} />
        <Step n={1} title="What are you building?">
          <div className="flex flex-col gap-1.5" role="radiogroup">
            {surfaces.map((s) => (
              <button
                key={s.value}
                type="button"
                role="radio"
                aria-checked={c.surface === s.value}
                onClick={() => set("surface")(s.value)}
                className="flex flex-col gap-0.5 rounded-lg border bg-background px-3 py-2 text-left transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none aria-checked:border-foreground/40 aria-checked:bg-accent"
              >
                <span className="text-sm font-medium">{s.title}</span>
                <span className="text-xs text-muted-foreground">{s.body}</span>
              </button>
            ))}
          </div>
        </Step>
        <Step n={2} title="Look">
          <div className="flex flex-col gap-2">
            <Label>Primary color</Label>
            <Swatches options={primaries} value={theme.values.color} swatch={primarySwatch} onChange={(v) => theme.set("color", v)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label>Base color</Label>
            <Swatches options={bases} value={theme.values.base} swatch={baseSwatch} onChange={(v) => theme.set("base", v)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label>Radius</Label>
            <ToggleGroup
              value={[theme.values.radius]}
              onValueChange={(v) => v[0] && theme.set("radius", v[0] as string)}
              variant="outline"
              size="sm"
            >
              {radii.map((r) => (
                <ToggleGroupItem key={r} value={r} aria-label={`Radius ${r}rem`}>
                  {r}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div className="flex flex-col gap-2">
            <Label>Surfaces</Label>
            <ToggleGroup
              value={[theme.values.surface]}
              onValueChange={(v) => v[0] && theme.set("surface", v[0] as string)}
              variant="outline"
              size="sm"
            >
              {lighting.map((l) => (
                <ToggleGroupItem key={l.value} value={l.value}>
                  {l.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div className="flex flex-col gap-2">
            <Label>Voice orb</Label>
            <ToggleGroup
              value={[orb]}
              onValueChange={(v) => v[0] && setOrb(v[0] as VoiceOrbVariant)}
              variant="outline"
              size="sm"
              className="grid grid-cols-3"
            >
              {orbs.map((o) => (
                <ToggleGroupItem key={o.value} value={o.value}>
                  {o.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <p className="text-xs text-muted-foreground">Same theme as the header&apos;s Customize menu.</p>
        </Step>
        <Step n={3} title="Parts">
          {c.surface === "panel" && (
            <>
              <Segmented
                label="Panel"
                value={c.panelVariant}
                onChange={set("panelVariant")}
                options={[
                  { value: "docked", label: "Docked" },
                  { value: "floating", label: "Floating" },
                ]}
              />
              <Segmented
                label="Surface"
                value={c.panelSurface}
                onChange={set("panelSurface")}
                options={[
                  { value: "card", label: "Card" },
                  { value: "glass", label: "Glass" },
                ]}
              />
            </>
          )}
          {c.surface === "voice" && (
            <>
              <Segmented
                label="Layout"
                value={c.voiceLayout}
                onChange={set("voiceLayout")}
                options={[
                  { value: "split", label: "With activity" },
                  { value: "focus", label: "Call only" },
                ]}
              />
              <Segmented
                label="Captions"
                value={c.captions}
                onChange={set("captions")}
                options={[
                  { value: "line", label: "Line" },
                  { value: "transcript", label: "Transcript" },
                  { value: "off", label: "Off" },
                ]}
              />
              <Segmented
                label="Backdrop"
                value={c.backdrop}
                onChange={set("backdrop")}
                options={[
                  { value: "none", label: "None" },
                  { value: "glow", label: "Glow" },
                ]}
              />
            </>
          )}
          {usesConversation(c) && (
            <>
              <Segmented
                label="Bubbles"
                value={c.bubbles}
                onChange={set("bubbles")}
                options={[
                  { value: "user", label: "User" },
                  { value: "all", label: "Both" },
                  { value: "none", label: "None" },
                ]}
              />
              <Segmented
                label="Density"
                value={c.density}
                onChange={set("density")}
                options={[
                  { value: "comfortable", label: "Comfortable" },
                  { value: "compact", label: "Compact" },
                ]}
              />
            </>
          )}
          {usesComposer(c) && (
            <>
              <Toggle label="Attachments" checked={c.attach} onChange={set("attach")} />
              <Toggle label="Tools menu" checked={c.tools} onChange={set("tools")} />
              <Toggle label="Model picker" checked={c.model} onChange={set("model")} />
              <Toggle label="Dictation" checked={c.mic} onChange={set("mic")} />
            </>
          )}
        </Step>
        {c.surface !== "voice" && (
          <Step n={4} title="Behaviour">
            {c.surface === "panel" && <Toggle label="Voice mode" checked={c.voice} onChange={set("voice")} />}
            <Toggle label="⌘K command bar" checked={c.commandBar} onChange={set("commandBar")} />
          </Step>
        )}
      </aside>

      <Tabs defaultValue="preview" className="min-w-0 gap-0 p-5 lg:h-[calc(100svh-3.5rem-1px)]">
        <div className="mb-4 flex items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="preview">Preview</TabsTrigger>
            <TabsTrigger value="code">Export</TabsTrigger>
          </TabsList>
          <span className="text-xs text-muted-foreground">Everything here is live: chat, open voice, try ⌘K.</span>
        </div>
        <TabsContent value="preview" className="flex min-h-0 flex-col">
          <div className="flex h-160 flex-col overflow-hidden rounded-2xl border bg-background lg:h-auto lg:min-h-0 lg:flex-1">
            {/* Keyed by surface so switching starts each app fresh. */}
            <AppPreview key={c.surface} c={c} />
          </div>
        </TabsContent>
        <TabsContent value="code" className={cn("min-h-0 overflow-y-auto")}>
          <StudioCode
            markdown={() => generateMarkdown(c, choice)}
            scopes={[
              {
                value: "install",
                label: "One install",
                code: oneInstall(c, choice),
                note: "Adds the theme, every component and the files that put them together. It replaces your theme variables, and leaves your root layout to you. Swap the simulated sessions for your backend.",
              },
              {
                value: "files",
                label: "Every file",
                code: everyFile(c, choice),
                note: "The same install, with the files it writes, to read before you run it.",
              },
            ]}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
