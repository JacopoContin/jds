"use client"

import * as React from "react"
import { cn } from "cn"

import { CodePanel } from "@/components/studio/code-panel"
import { ColorRow, ControlGroup, Range, Segmented, Toggle } from "@/components/studio/controls"
import { render } from "@/components/studio/jsx"
import { studioMarkdown } from "@/components/studio/markdown"
import { StudioHeader } from "@/components/studio/studio-header"
import { useDesign } from "@/components/studio/use-design"
import { StudioCode } from "@/components/studio/studio-code"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { CallControls, CallEnd, CallInterrupt, CallMute, CallStatus } from "@/components/voice/call-controls"
import { LiveTranscript } from "@/components/voice/live-transcript"
import {
  VoiceOrb,
  auraPalettes,
  type OrbPalette,
  type VoiceOrbVariant,
  type VoiceState,
} from "@/components/voice/voice-orb"
import { PushToTalk } from "@/components/voice/push-to-talk"
import { useAudioLevel } from "@/hooks/use-audio-level"
import { useSimulatedSpectrum } from "@/hooks/use-simulated-spectrum"
import { colors, nullable, number, oneOf, type Design } from "@/lib/studio-design"
import { orbVariants } from "@/lib/theme"

type Config = {
  variant: VoiceOrbVariant
  /**
   * One color choice. Primary and foreground tint any style; named palettes and custom
   * colors apply to the multi-color styles (aura, plasma, liquid, glass).
   */
  color: "primary" | "foreground" | Exclude<OrbPalette, "primary"> | "custom"
  /** Base, then three fields. Used when color is "custom". */
  custom: string[]
  size: number
  glow: number
  speed: number
  sensitivity: number
  /** Particles variant only. Null follows the size. */
  particles: number | null
  /** Shape and material; each applies only to the styles listed in `materials`. */
  thickness: number
  grain: number
  bars: number
  density: number
  turbulence: number
  filaments: number
  blobs: number
  gloss: number
}

type Surface = "stage" | "panel" | "call" | "compact"

const defaults: Config = {
  variant: "particles",
  custom: [...auraPalettes.iris],
  color: "primary",
  size: 200,
  glow: 0,
  speed: 1,
  sensitivity: 1,
  particles: null,
  thickness: 1,
  grain: 1,
  bars: 56,
  density: 1,
  turbulence: 1,
  filaments: 1,
  blobs: 5,
  gloss: 1,
}

const design: Design<Config> = {
  defaults,
  fields: {
    variant: oneOf(...(orbVariants as VoiceOrbVariant[])),
    color: oneOf("primary", "foreground", "iris", "ember", "cocoa", "mist", "custom"),
    custom: colors(4),
    size: number(16, 320),
    glow: number(0, 1),
    speed: number(0.25, 2),
    sensitivity: number(0, 2),
    particles: nullable(number(400, 6000)),
    thickness: number(0, 3),
    grain: number(0, 2),
    bars: number(16, 96),
    density: number(0.5, 2),
    turbulence: number(0, 2),
    filaments: number(0, 2),
    blobs: number(1, 8),
    gloss: number(0, 2),
  },
  normalize: settle,
}

type MaterialKey = "thickness" | "grain" | "bars" | "density" | "turbulence" | "filaments" | "blobs" | "gloss"

/** Shape and material controls per style, with slider ranges. Defaults match the component's. */
const materials: Partial<
  Record<VoiceOrbVariant, { key: MaterialKey; label: string; min: number; max: number; step: number; unit?: string }[]>
> = {
  ring: [{ key: "thickness", label: "Thickness", min: 0.4, max: 3, step: 0.1, unit: "×" }],
  aura: [{ key: "grain", label: "Grain", min: 0, max: 2, step: 0.1, unit: "×" }],
  bars: [{ key: "bars", label: "Bars", min: 16, max: 96, step: 4 }],
  halftone: [{ key: "density", label: "Density", min: 0.5, max: 2, step: 0.1, unit: "×" }],
  plasma: [
    { key: "turbulence", label: "Turbulence", min: 0, max: 2, step: 0.1, unit: "×" },
    { key: "filaments", label: "Filaments", min: 0, max: 2, step: 0.1, unit: "×" },
  ],
  liquid: [
    { key: "blobs", label: "Blobs", min: 1, max: 8, step: 1 },
    { key: "gloss", label: "Gloss", min: 0, max: 2, step: 0.1, unit: "×" },
  ],
  glass: [
    { key: "thickness", label: "Thickness", min: 0, max: 2, step: 0.1, unit: "×" },
    { key: "gloss", label: "Gloss", min: 0, max: 2, step: 0.1, unit: "×" },
  ],
}

/** Starting points: a variant plus the settings that make it read well. */
const presets: { name: string; config: Partial<Config> }[] = [
  { name: "Sphere", config: { variant: "particles" } },
  ...(process.env.NODE_ENV === "production" ? [] : [{ name: "Face", config: { variant: "face" as const, glow: 0.3 } }]),
  { name: "Halo", config: { variant: "ring", glow: 0.5 } },
  { name: "Signal", config: { variant: "wave", glow: 0.3, speed: 1.1 } },
  { name: "Iris", config: { variant: "aura", color: "iris", glow: 0.35 } },
  { name: "Ember", config: { variant: "aura", color: "ember", speed: 0.8 } },
  { name: "Glass", config: { variant: "glass", color: "iris", glow: 0.3 } },
  { name: "Plasma", config: { variant: "plasma", color: "iris", glow: 0.4 } },
  { name: "Lava", config: { variant: "liquid", color: "ember", glow: 0.25 } },
  { name: "Mercury", config: { variant: "liquid", color: "mist", speed: 0.8 } },
  { name: "Equalizer", config: { variant: "bars", sensitivity: 1.4 } },
  { name: "Print", config: { variant: "halftone", color: "foreground" } },
  { name: "Dot", config: { variant: "dot", size: 32, sensitivity: 1.4 } },
]

const states: { value: VoiceState; label: string; body: string; status: string }[] = [
  { value: "idle", label: "Idle", body: "Waiting. Slow, low-energy motion.", status: "Tap to talk" },
  { value: "connecting", label: "Connecting", body: "Session opening. Breathes until ready.", status: "Connecting…" },
  { value: "listening", label: "Listening", body: "Hearing the user. Follows mic level.", status: "Listening…" },
  { value: "thinking", label: "Thinking", body: "Working. Faster, turning motion.", status: "Thinking…" },
  { value: "speaking", label: "Speaking", body: "Agent talking. Follows output level.", status: "Speaking…" },
  {
    value: "error",
    label: "Error",
    body: "Something failed. Destructive and nearly still.",
    status: "Couldn't connect",
  },
]

const voiced = (s: VoiceState) => s === "listening" || s === "speaking"
const paletted = (v: VoiceOrbVariant) => v === "aura" || v === "plasma" || v === "liquid" || v === "glass"
/** Primary and foreground are tints; anything else is a multi-color palette. */
const tint = (color: Config["color"]) => color === "primary" || color === "foreground"
const paletteOf = (c: Config): OrbPalette | string[] =>
  !paletted(c.variant) || tint(c.color) ? "primary" : c.color === "custom" ? c.custom : (c.color as OrbPalette)
/** The dot is built for small spots; everything else needs room to show detail. */
const sizeRange = (v: VoiceOrbVariant) => (v === "dot" ? { min: 16, max: 96, step: 4 } : { min: 96, max: 320, step: 8 })

/** Brings settings from a link inside the chosen style's ranges, as its sliders would. */
function settle(c: Config): Config {
  const next = { ...c }
  const size = sizeRange(c.variant)
  next.size = Math.min(size.max, Math.max(size.min, c.size))
  if (!paletted(c.variant) && !tint(c.color)) next.color = "primary"
  for (const m of materials[c.variant] ?? []) next[m.key] = Math.min(m.max, Math.max(m.min, c[m.key]))
  return next
}

/** Style settings that differ from the component's defaults, as [prop, JS value] pairs. */
function styleProps(c: Config): [string, string][] {
  const p: [string, string][] = [["variant", `"${c.variant}"`]]
  const palette = paletteOf(c)
  if (Array.isArray(palette)) p.push(["palette", `[${palette.map((x) => `"${x}"`).join(", ")}]`])
  else if (palette !== "primary") p.push(["palette", `"${palette}"`])
  if (c.size !== 160) p.push(["size", `${c.size}`])
  if (c.glow > 0) p.push(["glow", `${c.glow}`])
  if (c.speed !== 1) p.push(["speed", `${c.speed}`])
  if (c.sensitivity !== 1) p.push(["sensitivity", `${c.sensitivity}`])
  if (c.variant === "particles" && c.particles !== null) p.push(["particles", `${c.particles}`])
  for (const m of materials[c.variant] ?? []) if (c[m.key] !== defaults[m.key]) p.push([m.key, `${c[m.key]}`])
  if (c.color === "foreground") p.push(["className", `"text-foreground"`])
  return p
}

/** The orb on its own, as JSX. */
function generateCode(c: Config) {
  const attr = ([k, v]: [string, string]) => (v.startsWith('"') ? `${k}=${v}` : `${k}={${v}}`)
  // Look first (variant, palette), then the live props, then the rest of the style.
  const style = styleProps(c)
  const look = style.filter(([k]) => k === "variant" || k === "palette")
  const rest = style.filter(([k]) => k !== "variant" && k !== "palette")
  const p = [...look.map(attr), "state={state}", "level={level}", ...rest.map(attr)]
  return `import { VoiceOrb } from "@/components/voice/voice-orb"

<VoiceOrb
  ${p.join("\n  ")}
/>`
}

/** Every orb in the app: a provider in the root layout, then orbs that only set size and live props. */
function generateAppCode(c: Config) {
  const attr = ([k, v]: [string, string]) => (v.startsWith('"') ? `${k}=${v}` : `${k}={${v}}`)
  const style = styleProps(c).filter(([k]) => k !== "size")
  const provider = render({ tag: "VoiceOrbProvider", props: style.map(attr), children: ["{children}"] })
  return `// app/layout.tsx: once, around your whole app
import { VoiceOrbProvider } from "@/components/voice/voice-orb"

${provider}

// Any orb, anywhere in the app, picks it up
<VoiceOrb state={state} level={level} size={${c.size}} />`
}

function generateMarkdown(c: Config, scope: string) {
  const app = scope === "app"
  const style = styleProps(c)
  const choices: [string, string][] = [
    ["Style", c.variant],
    ["Color", c.color === "custom" ? `custom palette ${c.custom.join(", ")}` : c.color],
    ["Size", `${c.size}px`],
    ...style
      .filter(([k]) => !["variant", "palette", "size", "className"].includes(k))
      .map(([k, v]) => [k[0].toUpperCase() + k.slice(1), v] as [string, string]),
  ]
  return studioMarkdown({
    title: "Voice orb style",
    intro: app
      ? "Apply this orb style to every voice orb in the app."
      : "Apply this orb style to one voice orb. Other orbs keep their own props.",
    choices,
    install: ["voice-orb"],
    placement: app
      ? [
          "Wrap the app once in VoiceOrbProvider, in the root layout (app/layout.tsx), with the props shown.",
          "Render VoiceOrb anywhere with size, state and level; it picks up the style. Props on a single orb override it.",
        ]
      : [
          "Render this VoiceOrb where the agent's presence shows: a call screen, a panel's voice mode, a composer button.",
          "Drive state from the voice session (idle, connecting, listening, thinking, speaking, error) and level from mic or playback loudness, 0 to 1.",
        ],
    code: app ? generateAppCode(c) : generateCode(c),
    notes: ["Plasma, liquid and glass are WebGL shaders and fall back to aura where WebGL isn't available."],
  })
}

/** The same style as the `orb` prop of the Voice agent recipe, which supplies state and level itself. */
function generateRecipeCode(c: Config) {
  return `<VoiceAgent
  session={session}
  orb={{
    ${styleProps(c)
      .map(([k, v]) => `${k}: ${v},`)
      .join("\n    ")}
  }}
/>`
}

function Orb({ c, state, level, size }: { c: Config; state: VoiceState; level: number; size?: number }) {
  return (
    <VoiceOrb
      variant={c.variant}
      palette={paletteOf(c)}
      state={state}
      level={level}
      size={size ?? c.size}
      glow={c.glow}
      speed={c.speed}
      sensitivity={c.sensitivity}
      particles={c.particles ?? undefined}
      thickness={c.thickness}
      grain={c.grain}
      bars={c.bars}
      density={c.density}
      turbulence={c.turbulence}
      filaments={c.filaments}
      blobs={c.blobs}
      gloss={c.gloss}
      className={cn(c.color === "foreground" && "text-foreground")}
    />
  )
}

type SurfaceProps = { c: Config; state: VoiceState; level: number }

/** Voice mode of an agent side panel. */
function PanelSurface({ c, state, level }: SurfaceProps) {
  return (
    <div className="flex h-104 w-90 max-w-full flex-col overflow-hidden rounded-2xl border bg-card shadow-lg">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <span className="text-sm font-medium">Agent</span>
        <span className="text-xs text-muted-foreground">Voice</span>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6">
        <Orb c={c} state={state} level={level} size={Math.min(c.size, 180)} />
        <span className="text-sm text-muted-foreground">{states.find((s) => s.value === state)!.status}</span>
      </div>
      <div className="flex justify-center border-t p-3">
        <Button variant="outline" size="sm">
          Back to chat
        </Button>
      </div>
    </div>
  )
}

/** A full voice call: orb, transcript and call controls. */
function CallSurface({ c, state, level }: SurfaceProps) {
  const [startedAt] = React.useState(() => Date.now())
  const segments = [
    { id: "a", speaker: "agent" as const, text: "Hi, this is Aria at Harbor Dental. How can I help?", final: true },
    {
      id: "u",
      speaker: "user" as const,
      text: "I need to move my cleaning to next week.",
      final: state !== "listening",
    },
  ]
  return (
    <div className="flex w-full max-w-md flex-col items-center gap-6">
      <div className="flex flex-col items-center gap-1">
        <span className="text-sm font-medium">Aria</span>
        <span className="text-xs text-muted-foreground">Front desk · Harbor Dental</span>
      </div>
      <Orb c={c} state={state} level={level} size={Math.min(c.size, 180)} />
      <LiveTranscript segments={segments} agentName="Aria" className="w-full" />
      <CallControls>
        <CallStatus state={state === "connecting" ? "connecting" : "connected"} startedAt={startedAt} />
        <CallMute />
        <CallInterrupt disabled={state !== "speaking"} />
        <CallEnd />
      </CallControls>
    </div>
  )
}

/** Small placements: a composer voice button, a panel header and a call pill. */
function CompactSurface({ c, state, level }: SurfaceProps) {
  return (
    <div className="flex w-full max-w-md flex-col gap-6">
      <div className="flex items-center gap-2 rounded-2xl border bg-card p-2 pl-4">
        <span className="flex-1 text-sm text-muted-foreground">Ask anything…</span>
        <span className="flex size-10 items-center justify-center rounded-full bg-muted">
          <Orb c={c} state={state} level={level} size={24} />
        </span>
      </div>
      <div className="flex items-center justify-between rounded-xl border bg-card px-4 py-3">
        <span className="flex items-center gap-2 text-sm font-medium">
          <Orb c={c} state={state} level={level} size={18} />
          Agent
        </span>
        <span className="text-xs text-muted-foreground">{states.find((s) => s.value === state)!.status}</span>
      </div>
      <div className="flex items-center gap-2 self-center rounded-full border bg-card py-1.5 pr-4 pl-2">
        <Orb c={c} state={state} level={level} size={20} />
        <span className="text-sm">On call</span>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">02:14</span>
      </div>
      <p className="text-center text-xs text-muted-foreground">
        Small spots favour the dot. Richer orbs lose their detail below about 32px.
      </p>
    </div>
  )
}

function StateCard({ c, state }: { c: Config; state: (typeof states)[number] }) {
  const { level } = useSimulatedSpectrum(voiced(state.value))
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border bg-background p-6">
      <div className="flex h-40 items-center justify-center">
        <Orb c={c} state={state.value} level={level} size={Math.min(c.size, 140)} />
      </div>
      <div className="flex flex-col items-center gap-1 text-center">
        <span className="text-sm font-medium">{state.label}</span>
        <span className="text-xs text-muted-foreground">{state.body}</span>
      </div>
    </div>
  )
}

export function VoiceOrbBuilder() {
  const { c, setC, share } = useDesign(design)
  const [state, setState] = React.useState<VoiceState>("listening")
  const [cycle, setCycle] = React.useState(false)
  const [surface, setSurface] = React.useState<Surface>("stage")
  // Hold to talk: listening follows your real mic, then the orb thinks and answers.
  const mic = useAudioLevel()
  const [holding, setHolding] = React.useState(false)
  const turn = React.useRef<ReturnType<typeof setTimeout>[]>([])
  const live = holding && mic.active
  const simulated = useSimulatedSpectrum(voiced(state) && !live)
  const level = live ? mic.level : simulated.level
  const set =
    <K extends keyof Config>(key: K) =>
    (value: Config[K]) =>
      setC((prev) => ({ ...prev, [key]: value }))

  const cancelTurn = () => {
    turn.current.forEach(clearTimeout)
    turn.current = []
  }
  React.useEffect(() => () => turn.current.forEach(clearTimeout), [])
  const startTalking = () => {
    cancelTurn()
    setCycle(false)
    setHolding(true)
    setState("listening")
    void mic.start()
  }
  // Let go: a beat of thinking, then a reply, then back to idle, like a real turn.
  const stopTalking = () => {
    setHolding(false)
    mic.stop()
    setState("thinking")
    turn.current = [setTimeout(() => setState("speaking"), 900), setTimeout(() => setState("idle"), 900 + 2800)]
  }

  // Walk through every state so transitions can be judged, not just end points.
  React.useEffect(() => {
    if (!cycle) return
    const id = setInterval(() => {
      setState((s) => states[(states.findIndex((x) => x.value === s) + 1) % states.length].value)
    }, 2600)
    return () => clearInterval(id)
  }, [cycle])

  const current = states.find((s) => s.value === state)!
  const range = sizeRange(c.variant)
  const surfaceProps = { c, state, level }

  return (
    <div className="grid min-h-0 flex-1 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <aside className="flex flex-col gap-5 overflow-y-auto border-b p-5 lg:h-[calc(100svh-3.5rem-1px)] lg:border-r lg:border-b-0">
        <StudioHeader title="Voice orb" share={share} onReset={() => setC(defaults)} />
        <ControlGroup title="Presets">
          <div className="grid grid-cols-3 gap-2">
            {presets.map((p) => {
              const preset = { ...defaults, ...p.config }
              return (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => setC(preset)}
                  className="flex flex-col items-center gap-2 rounded-lg border bg-background p-2 text-xs transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <span className="flex h-10 items-center justify-center">
                    <Orb
                      c={preset}
                      state="idle"
                      level={0}
                      size={preset.variant === "wave" ? 24 : preset.variant === "dot" ? 20 : 40}
                    />
                  </span>
                  {p.name}
                </button>
              )
            })}
          </div>
        </ControlGroup>
        <ControlGroup title="Look">
          <Segmented
            label="Style"
            value={c.variant}
            onChange={(v) =>
              setC((prev) => {
                // Keep the size inside the new style's range.
                const r = sizeRange(v)
                const size = prev.size < r.min || prev.size > r.max ? (v === "dot" ? 32 : 200) : prev.size
                // Single-color styles can't show a palette; fall back to primary.
                const color = !paletted(v) && !tint(prev.color) ? "primary" : prev.color
                return { ...prev, variant: v, size, color }
              })
            }
            options={[
              { value: "particles", label: "Particles" },
              // Not good enough to ship yet: only offered while developing.
              ...(process.env.NODE_ENV === "production" ? [] : [{ value: "face" as const, label: "Face" }]),
              { value: "ring", label: "Ring" },
              { value: "wave", label: "Wave" },
              { value: "aura", label: "Aura" },
              { value: "bars", label: "Bars" },
              { value: "halftone", label: "Halftone" },
              { value: "plasma", label: "Plasma" },
              { value: "liquid", label: "Liquid" },
              { value: "glass", label: "Glass" },
              { value: "dot", label: "Dot" },
            ]}
          />
          <Segmented
            label="Color"
            value={c.color}
            onChange={set("color")}
            options={[
              { value: "primary", label: "Primary" },
              { value: "foreground", label: "Foreground" },
              ...(paletted(c.variant)
                ? ([
                    { value: "iris", label: "Iris" },
                    { value: "ember", label: "Ember" },
                    { value: "cocoa", label: "Cocoa" },
                    { value: "mist", label: "Mist" },
                    { value: "custom", label: "Custom" },
                  ] as const)
                : []),
            ]}
          />
          {c.color === "custom" && (
            <ColorRow
              label="Colors"
              names={["Base", "Field 1", "Field 2", "Field 3"]}
              values={c.custom}
              onChange={set("custom")}
            />
          )}
          <Range label="Size" value={c.size} {...range} unit="px" onChange={set("size")} />
          <Range label="Glow" value={c.glow} min={0} max={1} step={0.05} onChange={set("glow")} />
        </ControlGroup>
        {(c.variant === "particles" || materials[c.variant]) && (
          <ControlGroup title="Shape and material">
            {c.variant === "particles" && (
              <Range
                label="Particles"
                value={c.particles ?? Math.round(Math.min(6000, c.size * c.size * 0.07))}
                min={400}
                max={6000}
                step={100}
                onChange={set("particles")}
              />
            )}
            {materials[c.variant]?.map((m) => (
              <Range
                key={m.key}
                label={m.label}
                value={c[m.key]}
                min={m.min}
                max={m.max}
                step={m.step}
                unit={m.unit}
                onChange={set(m.key)}
              />
            ))}
          </ControlGroup>
        )}
        <ControlGroup title="Motion">
          <Range label="Speed" value={c.speed} min={0.25} max={2} step={0.05} unit="×" onChange={set("speed")} />
          <Range
            label="Sensitivity"
            value={c.sensitivity}
            min={0}
            max={2}
            step={0.1}
            unit="×"
            onChange={set("sensitivity")}
          />
        </ControlGroup>
      </aside>

      <Tabs defaultValue="preview" className="min-w-0 gap-0 p-5 lg:h-[calc(100svh-3.5rem-1px)]">
        <div className="mb-4 flex items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="preview">Preview</TabsTrigger>
            <TabsTrigger value="states">All states</TabsTrigger>
            <TabsTrigger value="code">Code</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="preview" className="flex min-h-0 flex-col">
          <div className="flex h-160 flex-col overflow-hidden rounded-2xl border bg-background lg:h-auto lg:min-h-0 lg:flex-1">
            <div className="flex justify-center border-b p-3">
              <ToggleGroup
                value={[surface]}
                onValueChange={(v) => v[0] && setSurface(v[0] as Surface)}
                variant="outline"
                size="sm"
                aria-label="Preview surface"
              >
                <ToggleGroupItem value="stage">Stage</ToggleGroupItem>
                <ToggleGroupItem value="panel">Side panel</ToggleGroupItem>
                <ToggleGroupItem value="call">Call</ToggleGroupItem>
                <ToggleGroupItem value="compact">Compact</ToggleGroupItem>
              </ToggleGroup>
            </div>
            <div className="flex min-h-0 flex-1 overflow-auto p-6">
              {/* Auto margins centre the surface but let it scroll from the top when taller than the stage. */}
              <div className="m-auto flex w-full justify-center">
                {surface === "stage" && <Orb {...surfaceProps} />}
                {surface === "panel" && <PanelSurface {...surfaceProps} />}
                {surface === "call" && <CallSurface {...surfaceProps} />}
                {surface === "compact" && <CompactSurface {...surfaceProps} />}
              </div>
            </div>
            <div className="flex flex-col items-center gap-4 border-t p-5">
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {current.body}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-4">
                <ToggleGroup
                  value={[state]}
                  onValueChange={(v) => {
                    if (!v[0]) return
                    cancelTurn()
                    setCycle(false)
                    setState(v[0] as VoiceState)
                  }}
                  variant="outline"
                  size="sm"
                  className="flex-wrap"
                >
                  {states.map((s) => (
                    <ToggleGroupItem key={s.value} value={s.value}>
                      {s.label}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
                <Toggle label="Cycle states" checked={cycle} onChange={setCycle} />
              </div>
              <div className="flex items-center gap-3">
                <PushToTalk onPressStart={startTalking} onPressEnd={stopTalking} level={level} className="size-12" />
                <span className="text-xs text-muted-foreground">
                  {holding ? (mic.active ? "Listening to your mic…" : "Listening…") : "Hold to talk, or hold Space"}
                </span>
              </div>
            </div>
          </div>
        </TabsContent>
        <TabsContent value="states">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {states.map((s) => (
              <StateCard key={s.value} c={c} state={s} />
            ))}
          </div>
        </TabsContent>
        <TabsContent value="code" className="min-h-0 overflow-y-auto">
          <StudioCode
            markdown={(scope) => generateMarkdown(c, scope)}
            scopes={[
              {
                value: "instance",
                label: "This orb",
                code: generateCode(c),
                note: (
                  <>
                    Styles this orb only; other orbs keep their own props. Drive{" "}
                    <code className="font-mono">state</code> from your session and{" "}
                    <code className="font-mono">level</code> from mic or playback loudness.
                  </>
                ),
              },
              {
                value: "app",
                label: "Whole app",
                code: generateAppCode(c),
                note: "Every orb inside the provider gets this style; props on a single orb override it. Size stays per orb, since it depends on where the orb sits.",
              },
            ]}
          >
            <div className="mt-4">
              <CodePanel
                title="In the Voice agent recipe"
                code={generateRecipeCode(c)}
                note={
                  <>
                    The recipe supplies state and level from its session, and the same object works as{" "}
                    <code className="font-mono">orb</code> on the Agent side panel recipe.
                  </>
                }
              />
            </div>
          </StudioCode>
        </TabsContent>
      </Tabs>
    </div>
  )
}
