/**
 * A Studio design as URL query params, so it survives a reload and can be shared by link.
 * Links come from other people: every field only accepts values its control could produce.
 */

type Field<T> = {
  /** The value, or undefined when it isn't one this setting can have. */
  read: (raw: string) => T | undefined
  write: (value: T) => string
}

export type Design<C extends object> = {
  defaults: C
  fields: { [K in keyof C]-?: Field<C[K]> }
  /** Settles settings that depend on each other, e.g. a size that must fit the chosen style. */
  normalize?: (c: C) => C
}

/** Longest text a design carries; the Studio's text inputs stop at the same length. */
export const TEXT_LIMIT = 200

const clean = (n: number) => String(Math.round(n * 1e4) / 1e4)

export const oneOf = <T extends string>(...values: T[]): Field<T> => ({
  read: (raw) => values.find((v) => v === raw),
  write: (v) => v,
})

export const bool: Field<boolean> = {
  read: (raw) => (raw === "1" ? true : raw === "0" ? false : undefined),
  write: (v) => (v ? "1" : "0"),
}

/** Out of range values move to the nearest end. */
export const number = (min: number, max: number): Field<number> => ({
  read: (raw) => {
    const n = raw.trim() ? Number(raw) : NaN
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : undefined
  },
  write: clean,
})

export const nullable = <T>(field: Field<T>): Field<T | null> => ({
  read: (raw) => (raw === "auto" ? null : field.read(raw)),
  write: (v) => (v === null ? "auto" : field.write(v)),
})

export const text: Field<string> = {
  // One line, as an input would hold it.
  read: (raw) => raw.replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, " ").slice(0, TEXT_LIMIT),
  write: (v) => v,
}

/** A fixed number of #rrggbb colors, written without the # so links stay readable. */
export const colors = (count: number): Field<string[]> => ({
  read: (raw) => {
    const list = raw.split("-")
    return list.length === count && list.every((c) => /^[0-9a-f]{6}$/i.test(c)) ? list.map((c) => `#${c.toLowerCase()}`) : undefined
  },
  write: (v) => v.map((c) => c.slice(1)).join("-"),
})

const keysOf = <C extends object>(design: Design<C>) => Object.keys(design.fields) as (keyof C & string)[]

/** Reads a design, using the default for anything missing or not allowed. */
export function readDesign<C extends object>(design: Design<C>, params: URLSearchParams): C {
  const c = { ...design.defaults }
  for (const key of keysOf(design)) {
    const raw = params.get(key)
    const value = raw === null ? undefined : design.fields[key].read(raw)
    if (value !== undefined) c[key] = value
  }
  return design.normalize ? design.normalize(c) : c
}

/** Only the settings that differ from the defaults. */
export function writeDesign<C extends object>(design: Design<C>, c: C) {
  const params = new URLSearchParams()
  for (const key of keysOf(design)) {
    const value = design.fields[key].write(c[key])
    if (value !== design.fields[key].write(design.defaults[key])) params.set(key, value)
  }
  return params
}
