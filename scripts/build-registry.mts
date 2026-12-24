/**
 * Generates registry.json from lib/docs.ts. Dependencies are read from each file's
 * imports so the registry can't drift from the code. Run `pnpm registry:build`.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { baseColorVars, baseColors, colorPresets } from "../lib/colors.ts"
import { components } from "../lib/docs.ts"
import { installedPath, recipes } from "../lib/recipes.ts"
import { site } from "../lib/site.ts"
import { surfacePresets } from "../lib/surfaces.ts"

const NS = site.namespace

/**
 * Dependencies pinned to the range JDS builds with, so a future breaking release can't reach
 * new installs. cn is the one every component imports.
 */
const pkg = JSON.parse(readFileSync("package.json", "utf8")) as { dependencies: Record<string, string> }
const pinned = new Set(["cn", "ai", "@ai-sdk/react", "zod"])
const withVersion = (name: string) => (pinned.has(name) ? `${name}@${pkg.dependencies[name]}` : name)
const importRe = /from\s+["']([^"']+)["']/g

function fileType(path: string) {
  if (path.startsWith("hooks/")) return "registry:hook"
  if (path.startsWith("lib/")) return "registry:lib"
  if (path.startsWith("components/ui/")) return "registry:ui"
  return "registry:component"
}

function analyze(paths: string[]) {
  const deps = new Set<string>()
  const regDeps = new Set<string>()
  for (const path of paths) {
    for (const [, spec] of readFileSync(path, "utf8").matchAll(importRe)) {
      if (spec.startsWith("@/")) {
        const local = spec.slice(2)
        if (paths.some((p) => p.replace(/\.tsx?$/, "") === local)) continue
        if (local === "lib/icons" || local === "lib/motion") regDeps.add(`${NS}/utils`)
        else if (local === "lib/utils") continue
        else {
          // Resolve to the item that ships this file (hooks live inside their component's item).
          const owner = components.find((c) => c.files.some((f) => f.replace(/\.tsx?$/, "") === local))
          if (owner) regDeps.add(`${NS}/${owner.slug}`)
          else throw new Error(`${path} imports ${spec}, which no registry item ships`)
        }
      } else if (!spec.startsWith(".") && spec !== "react" && !spec.startsWith("react/") && !spec.startsWith("next/")) {
        const parts = spec.split("/")
        const pkg = spec.startsWith("@") ? parts.slice(0, 2).join("/") : parts[0]
        if (pkg !== "react-dom") deps.add(pkg)
      }
    }
  }
  return { dependencies: [...deps].sort().map(withVersion), registryDependencies: [...regDeps].sort() }
}

// A token set for light but not dark leaks into dark mode, because :root[data-*] outranks .dark.
for (const [name, light, dark] of [
  ...baseColors.map((b) => [`base-${b.name}`, baseColorVars(b, "light"), baseColorVars(b, "dark")] as const),
  ...colorPresets.map((p) => [`color-${p.name}`, p.light, p.dark] as const),
]) {
  const missing = Object.keys(light).filter((k) => !(k in dark))
  if (missing.length) throw new Error(`${name}: set in light but not dark: ${missing.join(", ")}`)
}

// Keep the preset CSS in globals.css in sync with lib/colors.ts.
const decl = (o: Record<string, string>) =>
  Object.entries(o)
    .map(([k, v]) => `  --${k}: ${v};`)
    .join("\n")
let presetCss = "\n/* Primary color presets. Generated from lib/colors.ts by scripts/build-registry.mts. */\n"
// Base colors first, so a primary color preset (same specificity, later) wins over the base's primary.
for (const b of baseColors) {
  presetCss += `:root[data-base="${b.name}"] {\n${decl(baseColorVars(b, "light"))}\n}\n:root.dark[data-base="${b.name}"] {\n${decl(baseColorVars(b, "dark"))}\n}\n`
}
for (const p of colorPresets) {
  presetCss += `:root[data-color="${p.name}"] {\n${decl(p.light)}\n}\n:root.dark[data-color="${p.name}"] {\n${decl(p.dark)}\n}\n`
}
// Surfaces also scope to any element: <div data-surface="lit"> lights only what's inside it.
for (const p of surfacePresets) {
  const sel = `[data-surface="${p.name}"]`
  presetCss += `:root${sel},\n${sel} {\n${decl(p.light)}\n}\n:root.dark${sel},\n.dark ${sel} {\n${decl(p.dark)}\n}\n`
}
const globals = readFileSync("app/globals.css", "utf8")
  .replace(/\n\/\* Primary color presets[\s\S]*?(?=\n@layer base)/, "")
  .replace("\n@layer base", presetCss + "\n@layer base")
writeFileSync("app/globals.css", globals)

const css = globals
const prefixed = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [`--${k}`, v]))
function vars(selector: RegExp) {
  const block = css.match(selector)?.[1] ?? ""
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, k, v]) => [k, v.trim()])
  )
}
const light = vars(/:root,\s*\.light\s*{([^}]*)}/)
const dark = vars(/\.dark\s*{([^}]*)}/)
const { radius, ...lightColors } = light

/**
 * Streamdown styles its markdown with Tailwind classes, which Tailwind only generates when told
 * to scan the package. Paths are relative to the stylesheet: app/ first, then src/app/.
 */
const streamdownSources = Object.fromEntries(
  ["..", "../.."].flatMap((up) =>
    ["streamdown", "@streamdown/code"].map((pkg) => [`@source "${up}/node_modules/${pkg}/dist/*.js"`, {}]),
  ),
)

/** The hook reads the panel's session types through a relative import, which analyze doesn't follow. */
const withPanel = (deps: ReturnType<typeof analyze>) => ({
  ...deps,
  registryDependencies: [`${NS}/agent-side-panel`, ...deps.registryDependencies],
})

const items: object[] = [
  {
    name: "style",
    type: "registry:style",
    title: `${site.name} style`,
    description: "Neutral light and dark themes, status colors, motion keyframes, and shared utilities.",
    dependencies: ["motion", "lucide-react", "tw-animate-css"],
    registryDependencies: [`${NS}/utils`],
    cssVars: {
      theme: {
        "color-success": "var(--success)",
        "color-success-foreground": "var(--success-foreground)",
        "color-warning": "var(--warning)",
        "color-warning-foreground": "var(--warning-foreground)",
        "color-info": "var(--info)",
        "color-info-foreground": "var(--info-foreground)",
        "color-destructive-foreground": "var(--destructive-foreground)",
        "color-surface-edge": "var(--surface-edge)",
        "inset-shadow-surface": "var(--surface-highlight)",
        "inset-shadow-well": "var(--surface-well)",
        "color-glass": "var(--glass)",
        "inset-shadow-glass": "var(--glass-highlight)",
        "ease-out-quint": "cubic-bezier(0.22, 1, 0.36, 1)",
        "ease-in-out-quart": "cubic-bezier(0.76, 0, 0.24, 1)",
        "animate-shimmer": "shimmer 2s linear infinite",
        "animate-pulse-soft": "pulse-soft 1.6s var(--ease-in-out-quart) infinite",
      },
      light: { radius, ...lightColors },
      dark,
    },
    css: {
      "@utility surface-sheen": {
        "background-image": "var(--surface-sheen)",
        "backdrop-filter": "var(--surface-backdrop)",
      },
      // Lets an app stay flat and light single components with data-surface="lit".
      ...Object.fromEntries(
        surfacePresets.flatMap((p) => [
          [`[data-surface="${p.name}"]`, prefixed(p.light)],
          [`.dark [data-surface="${p.name}"]`, prefixed(p.dark)],
        ])
      ),
      "@keyframes shimmer": { from: { "background-position": "100% 0" }, to: { "background-position": "-100% 0" } },
      "@keyframes pulse-soft": { "0%, 100%": { opacity: "0.4" }, "50%": { opacity: "1" } },
    },
  },
  {
    name: "utils",
    type: "registry:lib",
    title: "Icons and motion",
    description: "Semantic icon map and motion presets shared by every component.",
    dependencies: ["motion", "lucide-react"],
    files: [
      { path: "lib/icons.ts", type: "registry:lib" },
      { path: "lib/motion.ts", type: "registry:lib" },
    ],
  },
  ...baseColors.map((b) => ({
    name: `base-${b.name}`,
    type: "registry:theme",
    title: `${b.label} base`,
    description: `Tints the gray scale ${b.label.toLowerCase()} (hue ${b.hue}). Install after ${NS}/style, before a color preset.`,
    cssVars: { light: baseColorVars(b, "light"), dark: baseColorVars(b, "dark") },
  })),
  ...colorPresets.map((p) => ({
    name: `color-${p.name}`,
    type: "registry:theme",
    title: `${p.label} primary`,
    description: `Sets --primary and --ring to ${p.label.toLowerCase()}. Install after ${NS}/style.`,
    cssVars: { light: p.light, dark: p.dark },
  })),
  ...surfacePresets.map((p) => ({
    name: `surface-${p.name}`,
    type: "registry:theme",
    title: `${p.label} surfaces`,
    description: `${p.label} surfaces for cards, inputs and menus, for the whole app. To style one element, set data-surface="${p.name}" on it instead. Install after ${NS}/style.`,
    cssVars: { light: p.light, dark: p.dark },
  })),
  // The design rules ship as an agent skill, installed where Claude Code and other agents look.
  {
    name: "skills",
    type: "registry:item",
    title: `${site.name} skills`,
    description: "Design rules for coding agents: layout, type, color, motion, copy, mobile and agent UI.",
    files: readdirSync("skills/jds", { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile())
      .map((f) => {
        const path = join(f.parentPath, f.name)
        return { path, type: "registry:file", target: `.claude/${path}` }
      })
      .sort((a, b) => a.path.localeCompare(b.path)),
  },
  // Pro items are served by app/r/pro, never from the public registry.
  ...components.filter((c) => !c.pro).map((c) => ({
    name: c.slug,
    type: c.group === "ai" || c.group === "voice" ? "registry:component" : "registry:ui",
    title: c.title,
    description: c.description,
    ...analyze(c.files),
    ...(c.slug === "response" && { css: streamdownSources }),
    files: c.files.map((path) => ({ path, type: fileType(path) })),
  })),
  // Connects the side panel to a real model. Separate, so the panel itself installs without the AI SDK.
  {
    name: "agent-side-panel-ai-sdk",
    type: "registry:block",
    title: "Agent side panel for the AI SDK",
    description: "Runs the agent side panel on the AI SDK: a session hook and an API route with sample tools and signed approvals.",
    ...withPanel(analyze(["recipes/agent-side-panel-ai-sdk/use-ai-sdk-panel.ts", "recipes/agent-side-panel-ai-sdk/route.ts"])),
    files: [
      {
        path: "recipes/agent-side-panel-ai-sdk/use-ai-sdk-panel.ts",
        type: "registry:component",
        target: installedPath("recipes/agent-side-panel-ai-sdk/use-ai-sdk-panel.ts"),
      },
      { path: "recipes/agent-side-panel-ai-sdk/route.ts", type: "registry:file", target: "app/api/agent/route.ts" },
    ],
  },
  // Recipes install as blocks: their own files land together in components/<slug>/ so relative
  // imports keep working; shared hooks they list go where hooks normally go.
  ...recipes.map((r) => ({
    name: r.slug,
    type: "registry:block",
    title: r.title,
    description: r.description,
    ...analyze(r.files),
    files: r.files.map((path) =>
      path.startsWith("recipes/")
        ? { path, type: "registry:component", target: installedPath(path) }
        : { path, type: fileType(path) },
    ),
  })),
]

// Components and recipes share one namespace; a clash would silently shadow an item.
const names = items.map((i) => (i as { name: string }).name)
const clash = names.filter((n, i) => names.indexOf(n) !== i)
if (clash.length) throw new Error(`Duplicate registry item names: ${clash.join(", ")}`)

writeFileSync(
  "registry.json",
  JSON.stringify(
    { $schema: "https://ui.shadcn.com/schema/registry.json", name: "jds", homepage: site.url, items },
    null,
    2
  ) + "\n"
)
console.log(`registry.json: ${items.length} items`)
