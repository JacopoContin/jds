import { baseColorVars, baseColors, colorPresets } from "./colors.ts"
import { site } from "./site.ts"
import { surfacePresets } from "./surfaces.ts"

/** The choices in the header's Customize panel. */
export type ThemeChoice = { color: string; base: string; radius: string; font: string; surface: string; orb: string }

export const themeDefaults: ThemeChoice = {
  color: "neutral",
  base: "neutral",
  radius: "0.625",
  font: "geist",
  surface: "flat",
  orb: "particles",
}

/** Orb styles people can pick. Face isn't good enough to ship yet, so only development has it. */
export const orbVariants: string[] = [
  "particles",
  ...(process.env.NODE_ENV === "production" ? [] : ["face"]),
  "ring",
  "wave",
  "aura",
  "bars",
  "halftone",
  "plasma",
  "liquid",
  "glass",
  "dot",
]

const SYSTEM_FONT = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif'

/** Reads a choice from query params, falling back to defaults for anything missing or unknown. */
export function parseTheme(params: URLSearchParams): ThemeChoice {
  const pick = (key: keyof ThemeChoice, allowed: string[]) => {
    const v = params.get(key)
    return v && allowed.includes(v) ? v : themeDefaults[key]
  }
  return {
    color: pick("color", ["neutral", ...colorPresets.map((p) => p.name)]),
    base: pick("base", ["neutral", ...baseColors.map((b) => b.name)]),
    radius: pick("radius", ["0", "0.3", "0.5", "0.625", "0.75", "1"]),
    font: pick("font", ["geist", "inter", "system"]),
    surface: pick("surface", ["flat", ...surfacePresets.map((p) => p.name)]),
    orb: pick("orb", orbVariants),
  }
}

/**
 * A shadcn registry theme item for a choice: the overrides on top of the JDS style (base grays,
 * primary, radius, surface lighting, and a system font stack; Geist and Inter load through
 * next/font in the layout instead). It doesn't depend on the style: install that first, see
 * `themeInstall`.
 */
export function themeItem(t: ThemeChoice) {
  const base = baseColors.find((b) => b.name === t.base)
  const color = colorPresets.find((p) => p.name === t.color)
  const surface = surfacePresets.find((p) => p.name === t.surface)
  const light: Record<string, string> = { ...(base && baseColorVars(base, "light")), ...color?.light, ...surface?.light }
  const dark: Record<string, string> = { ...(base && baseColorVars(base, "dark")), ...color?.dark, ...surface?.dark }
  if (t.radius !== themeDefaults.radius) light.radius = `${t.radius}rem`
  if (t.font === "system") light["font-sans"] = dark["font-sans"] = SYSTEM_FONT
  return {
    $schema: "https://ui.shadcn.com/schema/registry-item.json",
    name: "theme",
    type: "registry:theme",
    title: `${site.name} theme`,
    description: describe(t),
    cssVars: { light, dark },
  }
}

const tokenKeys = ["color", "base", "radius", "font", "surface", "orb"] as const

/** A whole theme as one query value, e.g. "rose_neutral_0.5_inter_lit_ring". */
export const themeToken = (t: ThemeChoice) => tokenKeys.map((k) => t[k]).join("_")

/** Reads a token, or null when it isn't one. Unknown parts fall back to the defaults. */
export function parseThemeToken(token: string | null): ThemeChoice | null {
  const parts = token?.split("_")
  if (parts?.length !== tokenKeys.length) return null
  return parseTheme(new URLSearchParams(tokenKeys.map((k, i) => [k, parts[i]])))
}

/** Only the parts that differ from the defaults, as query params. */
export function themeQuery(t: ThemeChoice) {
  const params = new URLSearchParams()
  for (const key of ["color", "base", "radius", "font", "surface"] as const) {
    if (t[key] !== themeDefaults[key]) params.set(key, t[key])
  }
  return params.toString()
}

export const themeUrl = (t: ThemeChoice) => {
  const query = themeQuery(t)
  return `${site.url}/r/theme${query ? `?${query}` : ""}`
}

export const isDefaultTheme = (t: ThemeChoice) => themeQuery(t) === ""

/**
 * The install for a theme plus registry items, as commands without the runner (for Command).
 * Two runs when the theme isn't the default: shadcn writes a dependency's variables after the
 * item that needs it, so a theme that pulled in the style was overwritten by it. The style and
 * items go first, then the theme on top.
 */
export function themeInstall(t: ThemeChoice, items: string[] = []) {
  const first = `shadcn@latest add ${[`${site.namespace}/style`, ...items].join(" ")}`
  return isDefaultTheme(t) ? [first] : [first, `shadcn@latest add "${themeUrl(t)}"`]
}

function describe(t: ThemeChoice) {
  return `Primary ${t.color}, base ${t.base}, radius ${t.radius}rem, font ${t.font}, ${t.surface} surfaces.`
}

/** What the font choice needs in the root layout; nothing for the system stack. */
export function fontSnippet(t: ThemeChoice) {
  if (t.font === "system") return null
  const name = t.font === "inter" ? "Inter" : "Geist"
  return `import { ${name} } from "next/font/google"

const sans = ${name}({ variable: "--font-sans", subsets: ["latin"] })

<html lang="en" className={sans.variable}>`
}

export const orbSnippet = (t: ThemeChoice) =>
  `import { VoiceOrbProvider } from "@/components/voice/voice-orb"

<VoiceOrbProvider variant="${t.orb}">{children}</VoiceOrbProvider>`
