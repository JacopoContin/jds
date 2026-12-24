import { expect, test, type Page } from "@playwright/test"

import { attr, jsxText } from "../components/studio/jsx"
import { experienceDefaults, experienceDesign, experienceUrl } from "../lib/experience"
import { bool, colors, number, oneOf, readDesign, text, writeDesign, type Design } from "../lib/studio-design"
import { parseThemeToken, themeToken } from "../lib/theme"

/** A Studio design lives in the address bar: it survives a reload and opens the same for someone else. */

type Sample = { shape: "round" | "square"; on: boolean; size: number; name: string; tint: string[] }
const sample: Design<Sample> = {
  defaults: { shape: "round", on: true, size: 20, name: "Agent", tint: ["#000000", "#ffffff"] },
  fields: { shape: oneOf("round", "square"), on: bool, size: number(10, 40), name: text, tint: colors(2) },
}

test("design: only changes are written, and they read back the same", () => {
  expect(writeDesign(sample, sample.defaults).toString()).toBe("")
  const c: Sample = { shape: "square", on: false, size: 0.1 + 20.2, name: 'Say "hi" & go', tint: ["#aa0011", "#00bb22"] }
  const back = readDesign(sample, new URLSearchParams(writeDesign(sample, c).toString()))
  expect(back).toEqual({ ...c, size: 20.3 })
})

test("design: a link can't set what the controls can't", () => {
  const read = (query: string) => readDesign(sample, new URLSearchParams(query))
  expect(read("shape=star&on=yes&size=&tint=red-blue&other=1")).toEqual(sample.defaults)
  expect(read("size=9999").size).toBe(40)
  expect(read("size=Infinity").size).toBe(20)
  expect(read("name=a%0A%E2%80%AEb").name).toBe("a b")
  expect(read(`name=${"x".repeat(900)}`).name).toHaveLength(200)
})

test("design: text from a link stays text in the generated code", () => {
  expect(attr("title", "Agent")).toBe('title="Agent"')
  expect(attr("title", '" onLoad={evil()} x="')).toBe('title={"\\" onLoad={evil()} x=\\""}')
  expect(jsxText("Orders · 128 rows")).toBe("Orders · 128 rows")
  expect(jsxText("{evil()}")).toBe('{"{evil()}"}')
})

test("theme token: reads back, and drops anything unknown", () => {
  const t = { color: "rose", base: "stone", radius: "1", font: "inter", surface: "lit", orb: "ring" }
  expect(parseThemeToken(themeToken(t))).toEqual(t)
  expect(parseThemeToken("rose")).toBeNull()
  expect(parseThemeToken('x_y_z_w_v_"}/>')?.orb).toBe("particles")
})

const address = (page: Page) => new URL(page.url())

test("studio: a reload keeps the design", async ({ page }) => {
  await page.goto("/studio/artifact?utm=mail")
  await expect(async () => {
    await page.getByRole("button", { name: "Sheet", exact: true }).click()
    await expect.poll(() => address(page).searchParams.get("opens"), { timeout: 1000 }).toBe("sheet")
  }).toPass()
  await page.reload()
  await expect(page.getByRole("button", { name: "Sheet", exact: true })).toHaveAttribute("aria-pressed", "true")
  await page.getByRole("button", { name: "Reset" }).click()
  // Back to a clean address, keeping what isn't the design's.
  await expect.poll(() => address(page).search).toBe("?utm=mail")
})

const studios = {
  artifact: "opens=sheet",
  background: "variant=aurora&speed=2",
  "command-bar": "askLabel=Ask+Ada&width=xl",
  conversation: "bubbles=all&tools=compact",
  experience: "surface=chat&tools=1",
  motion: "springs=700_0-420_0-220_8&rise=12",
  "nav-sidebar": "variant=floating&width=280",
  "prompt-input": "placeholder=Ask+Ada&submitShape=square",
  "side-panel": "side=left&width=480",
  "voice-call": "agentName=Ada&orbSize=120",
  "voice-orb": "variant=plasma&color=custom&custom=112233-445566-778899-aabbcc",
  "voice-panel": "layout=fullscreen&intensity=0.5",
}

for (const [slug, query] of Object.entries(studios)) {
  test(`studio: ${slug} opens the design in a link and copies it back`, async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"])
    await page.goto(`/studio/${slug}?${query}`)
    // Copying works once the page is interactive and has read its address.
    await expect(async () => {
      await page.getByRole("button", { name: /Copy link|Copied/ }).click()
      const link = new URL(await page.evaluate(() => navigator.clipboard.readText()))
      expect(link.pathname).toBe(`/studio/${slug}`)
      for (const [key, value] of new URLSearchParams(query)) expect(link.searchParams.get(key)).toBe(value)
    }).toPass()
  })
}

test("experience: a link's theme shows here without replacing the visitor's own", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("jds:color", "emerald"))
  await page.goto("/studio/experience?theme=rose_neutral_1_geist_flat_ring")
  const html = page.locator("html")
  await expect(html).toHaveAttribute("data-color", "rose")
  expect(await page.evaluate(() => localStorage.getItem("jds:color"))).toBe("emerald")
  await page.getByRole("link", { name: "Components" }).first().click()
  await expect(html).toHaveAttribute("data-color", "emerald")
})

test("experience: one registry item installs the design with its theme", async ({ request }) => {
  const theme = { color: "rose", base: "neutral", radius: "1", font: "geist", surface: "flat", orb: "ring" }
  for (const surface of ["chat", "panel", "voice"] as const) {
    const url = new URL(experienceUrl({ ...experienceDefaults, surface }, theme))
    expect(readDesign(experienceDesign, url.searchParams).surface).toBe(surface)
    const item = await (await request.get(`${url.pathname}${url.search}`)).json()
    expect(item.cssVars.light.radius).toBe("1rem")
    expect(Object.keys(item.cssVars.light).length).toBeGreaterThan(20)
    const code = item.files.map((f: { content: string }) => f.content).join("\n")
    expect(code).toContain('<VoiceOrbProvider variant="ring">')
    // Every component the files import is one the item installs.
    for (const [, name] of code.matchAll(/@\/components\/(?:ai|ui|voice)\/([\w-]+)"/g))
      expect(item.registryDependencies).toContain(`@jds/${name}`)
    for (const dep of item.registryDependencies)
      expect((await request.get(`/r/${dep.replace("@jds/", "")}.json`)).ok()).toBe(true)
  }
})
