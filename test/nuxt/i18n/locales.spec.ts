import { describe, expect, it } from "vitest"

type Messages = { [key: string]: string | Messages }

/** Every key path of a locale's messages, as "a.b.c" */
const keyPaths = (messages: Messages, prefix = ""): string[] =>
  Object.entries(messages).flatMap(([key, value]) =>
    typeof value === "object" ? keyPaths(value, `${prefix}${key}.`) : [`${prefix}${key}`]
  )

describe("locales", () => {
  // A key missing in one language falls back to French without a warning in production
  it("have the same keys in English and French", () => {
    const i18n = useNuxtApp().$i18n
    const en = keyPaths(i18n.getLocaleMessage("en") as Messages)
    const fr = keyPaths(i18n.getLocaleMessage("fr") as Messages)

    expect(en.filter((key) => !fr.includes(key))).toEqual([])
    expect(fr.filter((key) => !en.includes(key))).toEqual([])
  })
})
