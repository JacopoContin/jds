"use client"

import * as React from "react"

import { readDesign, writeDesign, type Design } from "@/lib/studio-design"

/** Something a design needs besides its own settings, like the site theme. */
type Extra = {
  /** Always part of a shared link. */
  params: Record<string, string>
  /** Whether it differs from what a first-time visitor sees, so it belongs in the address bar. */
  changed: boolean
  read: (params: URLSearchParams) => void
}

/** Long enough that dragging a slider writes once: Safari refuses over 100 history writes in 30 seconds. */
const WRITE_MS = 250

/**
 * A Studio's settings, kept in the address bar: reloading keeps the design, and the link opens it
 * for someone else. `share` is the full link to the design as it is now.
 */
export function useDesign<C extends object>(design: Design<C>, extra?: Extra) {
  const [c, setC] = React.useState<C>(design.defaults)
  // The page is prerendered with the defaults; the address is only known in the browser.
  const [ready, setReady] = React.useState(false)
  const readExtra = React.useRef(extra?.read)

  React.useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled) return
      const params = new URLSearchParams(window.location.search)
      setC(readDesign(design, params))
      readExtra.current?.(params)
      setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [design])

  // Strings, so the effect below only reruns when the design changes, not on every preview frame.
  const settings = writeDesign(design, c).toString()
  const extras = new URLSearchParams(extra?.params).toString()
  const changed = !!extra?.changed

  React.useEffect(() => {
    if (!ready) return
    const id = setTimeout(() => {
      const next = designUrl(design, settings, extras, changed)
      if (next !== window.location.href) window.history.replaceState(null, "", next)
    }, WRITE_MS)
    return () => clearTimeout(id)
  }, [design, ready, settings, extras, changed])

  return { c, setC, share: () => designUrl(design, settings, extras, true) }
}

/** The current address with a design's params in place of the old ones. Params that aren't the design's stay. */
function designUrl<C extends object>(design: Design<C>, settings: string, extras: string, withExtras: boolean) {
  const url = new URL(window.location.href)
  const extra = [...new URLSearchParams(extras)]
  // Once a link carries the extras it keeps them, so a reload never falls back to the visitor's own.
  const keep = withExtras || settings !== "" || extra.some(([key]) => url.searchParams.has(key))
  for (const key of Object.keys(design.fields)) url.searchParams.delete(key)
  for (const [key, value] of new URLSearchParams(settings)) url.searchParams.set(key, value)
  for (const [key, value] of extra) {
    if (keep) url.searchParams.set(key, value)
    else url.searchParams.delete(key)
  }
  return url.href
}
