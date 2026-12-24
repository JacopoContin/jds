"use client"

import * as React from "react"

import { Button } from "@/components/ui/button"
import { CheckIcon, SourceIcon } from "@/lib/icons"

/** The top of a Studio's settings: its name, a link to this exact design, and a way back to the defaults. */
export function StudioHeader({ title, share, onReset }: { title: string; share: () => string; onReset: () => void }) {
  const [copied, setCopied] = React.useState(false)
  return (
    <div className="flex items-center justify-between gap-2">
      <h1 className="truncate text-sm font-semibold">{title}</h1>
      <div className="flex shrink-0 items-center">
        <Button
          variant="ghost"
          size="xs"
          onClick={async () => {
            await navigator.clipboard.writeText(share())
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }}
        >
          {copied ? <CheckIcon /> : <SourceIcon />}
          {copied ? "Copied" : "Copy link"}
        </Button>
        <Button variant="ghost" size="xs" onClick={onReset}>
          Reset
        </Button>
      </div>
    </div>
  )
}
