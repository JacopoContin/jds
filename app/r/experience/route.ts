import { experienceDesign, experienceItem } from "@/lib/experience"
import { readDesign } from "@/lib/studio-design"
import { parseTheme, parseThemeToken } from "@/lib/theme"
import registry from "@/registry.json"

/**
 * A design from Build an experience as one registry item: the style with its theme, every
 * component, and the files that put them together. Every choice comes from a fixed list, so
 * nothing in the address can end up in the code it returns.
 */
export function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const style = registry.items.find((i) => i.name === "style") as unknown as Parameters<typeof experienceItem>[2]
  const theme = parseThemeToken(params.get("theme")) ?? parseTheme(new URLSearchParams())
  return Response.json(experienceItem(readDesign(experienceDesign, params), theme, style), {
    headers: { "Cache-Control": "public, max-age=3600" },
  })
}
