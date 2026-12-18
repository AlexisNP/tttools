<script setup lang="ts">
import { PhArrowCounterClockwise, PhCopy, PhX } from "@phosphor-icons/vue"
import { UiButton, UiInput, UiLabel } from "#components"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"
import { cssColorToRgba, toHex } from "../color"
import { OVERRIDES_STYLE_ID, readThemeValues, resolveVars, type ThemeValues } from "../themeValues"
import {
  emptyOverrides,
  isSafeUrl,
  overridesCss,
  parseOverrides,
  themeCss,
  type TokenOverrides
} from "../tokenOverrides"
import { THEME_TOKENS } from "../tokens"

/**
 * The theme editor: every theme value, light and dark, applied to the page as it is edited.
 * Edits stay in this browser (local storage) until copied into theme.css.
 */
const open = defineModel<boolean>("open", { default: false })

const STORAGE_KEY = "kit-token-overrides"
const FONT_LINK_ID = "kit-font-stylesheet"
const RADIUS = "--radius"
const FONT = "--font-sans"

const modes = ["light", "dark"] as const
type Mode = (typeof modes)[number]
const colorTokens = THEME_TOKENS.filter((token) => token.kind === "color").map((t) => t.name)
const numberTokens = THEME_TOKENS.filter((token) => token.kind === "number").map((t) => t.name)

const { toast } = useToast()

const overrides = ref<TokenOverrides>(emptyOverrides())
const base = ref<ThemeValues>({ light: {}, dark: {} })
/** Fields holding a value the browser does not take as a colour, keyed "mode:name" */
const invalid = ref(new Set<string>())

function effective(mode: Mode, name: string): string {
  return overrides.value[mode][name] ?? base.value[mode][name] ?? ""
}

/** What the colour input shows: the value as `#rrggbb`, its `var()` resolved */
function hexOf(mode: Mode, name: string): string {
  const values = { ...base.value[mode], ...overrides.value[mode] }
  return toHex(cssColorToRgba(resolveVars(effective(mode, name), values)))
}

/** `record` without `name` */
function without(record: Record<string, string>, name: string): Record<string, string> {
  return Object.fromEntries(Object.entries(record).filter(([key]) => key !== name))
}

function isEdited(name: string): boolean {
  return name in overrides.value.light || name in overrides.value.dark
}

function setColor(mode: Mode, name: string, value: string) {
  const key = `${mode}:${name}`
  const colour = value.trim()
  if (colour && !CSS.supports("color", colour)) {
    invalid.value.add(key)
    return
  }
  invalid.value.delete(key)
  if (colour) overrides.value[mode][name] = colour
  else overrides.value[mode] = without(overrides.value[mode], name)
}

function numberOf(mode: Mode, name: string): number {
  return Number.parseFloat(effective(mode, name)) || 0
}

function setNumber(mode: Mode, name: string, value: string) {
  overrides.value[mode][name] = value
}

function resetToken(name: string) {
  for (const mode of modes) {
    overrides.value[mode] = without(overrides.value[mode], name)
    invalid.value.delete(`${mode}:${name}`)
  }
}

const radius = computed<number>(() => {
  const value = overrides.value.shared[RADIUS] ?? base.value.light[RADIUS] ?? "0.5rem"
  return Number.parseFloat(value) || 0
})

function setShared(name: string, value: string) {
  if (value.trim()) overrides.value.shared[name] = value.trim()
  else overrides.value.shared = without(overrides.value.shared, name)
}

const fontUrlInvalid = ref(false)
function setFontUrl(value: string) {
  const url = value.trim()
  fontUrlInvalid.value = url !== "" && !isSafeUrl(url)
  if (!fontUrlInvalid.value) overrides.value.fontUrl = url
}

function resetAll() {
  overrides.value = emptyOverrides()
  invalid.value.clear()
  fontUrlInvalid.value = false
}

/** Puts the overrides on the page, keeps them, and tells the kit's tables to measure again */
function apply() {
  let style = document.getElementById(OVERRIDES_STYLE_ID)
  if (!style) {
    style = document.createElement("style")
    style.id = OVERRIDES_STYLE_ID
    document.head.appendChild(style)
  }
  style.textContent = overridesCss(overrides.value)

  // Only a stylesheet the user asked for: the kit makes no outside request on its own
  let link = document.getElementById(FONT_LINK_ID) as HTMLLinkElement | null
  const url = overrides.value.fontUrl
  if (isSafeUrl(url)) {
    if (!link) {
      link = document.createElement("link")
      link.id = FONT_LINK_ID
      link.rel = "stylesheet"
      document.head.appendChild(link)
    }
    if (link.getAttribute("href") !== url) link.href = url
  } else {
    link?.remove()
  }

  const css = themeCss(overrides.value)
  if (css) localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides.value))
  else localStorage.removeItem(STORAGE_KEY)

  window.dispatchEvent(new Event("kit:tokens"))
}

watch(overrides, apply, { deep: true })

onMounted(() => {
  overrides.value = parseOverrides(localStorage.getItem(STORAGE_KEY))
})

// Read again on each opening: the stylesheets change as theme.css is edited
watch(open, (isOpen) => {
  if (isOpen)
    base.value = readThemeValues(document, [...colorTokens, ...numberTokens, RADIUS, FONT])
})

async function copyCss() {
  const css = themeCss(overrides.value)
  const { error } = await tryCatch(navigator.clipboard.writeText(css))
  toast(
    error
      ? { title: "Could not copy the CSS", variant: "destructive", duration: ToastLifetime.MEDIUM }
      : {
          title: css ? "CSS copied" : "Nothing to copy: no value was edited",
          duration: ToastLifetime.SHORT
        }
  )
}
</script>

<template>
  <aside
    v-if="open"
    aria-label="Theme editor"
    data-testid="kit-token-editor"
    class="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l bg-background text-foreground shadow-xl md:w-96"
  >
    <header class="flex items-center gap-2 border-b p-3">
      <h2 class="mr-auto font-semibold">Theme</h2>
      <UiButton size="sm" variant="outline" data-testid="kit-theme-copy" @click="copyCss">
        <PhCopy size="16" /> Copy CSS
      </UiButton>
      <UiButton size="sm" variant="outline" data-testid="kit-theme-reset" @click="resetAll">
        Reset all
      </UiButton>
      <UiButton
        size="icon"
        variant="ghost"
        aria-label="Close the theme editor"
        @click="open = false"
      >
        <PhX size="18" />
      </UiButton>
    </header>

    <div class="grow space-y-6 overflow-y-auto p-3">
      <p class="text-xs text-muted-foreground">
        Edits live only in this browser. Copy CSS and paste into
        <code>app/assets/theme.css</code> to keep them.
      </p>

      <section class="space-y-3">
        <div class="grid grid-cols-2 gap-2 text-xs font-semibold text-muted-foreground">
          <span>Light</span><span>Dark</span>
        </div>
        <ul class="space-y-3">
          <li v-for="name in colorTokens" :key="name" class="space-y-1">
            <div class="flex h-6 items-center justify-between">
              <span class="font-mono text-xs font-semibold">
                {{ name }}
                <span v-if="isEdited(name)" class="text-accent-strong">· edited</span>
              </span>
              <UiButton
                v-if="isEdited(name)"
                size="icon"
                variant="ghost"
                class="size-6"
                :aria-label="`Reset ${name}`"
                @click="resetToken(name)"
              >
                <PhArrowCounterClockwise size="14" />
              </UiButton>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div v-for="mode in modes" :key="mode" class="flex min-w-0 items-center gap-1">
                <input
                  type="color"
                  class="size-8 shrink-0 cursor-pointer rounded border bg-transparent p-0.5"
                  :value="hexOf(mode, name)"
                  :aria-label="`${name}, ${mode} mode`"
                  :data-testid="`kit-token-${mode}${name}-picker`"
                  @input="setColor(mode, name, ($event.target as HTMLInputElement).value)"
                />
                <UiInput
                  :model-value="effective(mode, name)"
                  class="h-8 min-w-0 px-2 font-mono text-xs"
                  :class="{ 'border-destructive': invalid.has(`${mode}:${name}`) }"
                  :aria-label="`${name}, ${mode} mode, any CSS colour`"
                  :aria-invalid="invalid.has(`${mode}:${name}`) || undefined"
                  :data-testid="`kit-token-${mode}${name}`"
                  @change="setColor(mode, name, ($event.target as HTMLInputElement).value)"
                />
              </div>
            </div>
          </li>
        </ul>
      </section>

      <section v-for="name in numberTokens" :key="name" class="space-y-2">
        <div class="flex h-6 items-center justify-between">
          <span class="font-mono text-xs font-semibold">
            {{ name }}
            <span v-if="isEdited(name)" class="text-accent-strong">· edited</span>
          </span>
          <UiButton
            v-if="isEdited(name)"
            size="icon"
            variant="ghost"
            class="size-6"
            :aria-label="`Reset ${name}`"
            @click="resetToken(name)"
          >
            <PhArrowCounterClockwise size="14" />
          </UiButton>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <label v-for="mode in modes" :key="mode" class="space-y-1 text-xs">
            <span class="block font-mono">{{ mode }}: {{ numberOf(mode, name) }}</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              class="w-full accent-primary"
              :value="numberOf(mode, name)"
              :aria-label="`${name}, ${mode} mode`"
              :data-testid="`kit-token-${mode}${name}`"
              @input="setNumber(mode, name, ($event.target as HTMLInputElement).value)"
            />
          </label>
        </div>
      </section>

      <section class="space-y-2">
        <div class="flex items-center justify-between">
          <UiLabel for="kit-token-radius" class="font-mono text-xs">
            --radius: {{ radius }}rem
          </UiLabel>
          <UiButton
            v-if="RADIUS in overrides.shared"
            size="icon"
            variant="ghost"
            class="size-6"
            aria-label="Reset --radius"
            @click="setShared(RADIUS, '')"
          >
            <PhArrowCounterClockwise size="14" />
          </UiButton>
        </div>
        <input
          id="kit-token-radius"
          type="range"
          min="0"
          max="1.5"
          step="0.0625"
          class="w-full accent-primary"
          :value="radius"
          @input="setShared(RADIUS, `${($event.target as HTMLInputElement).value}rem`)"
        />
      </section>

      <section class="space-y-2">
        <div class="flex items-center justify-between">
          <UiLabel for="kit-token-font" class="font-mono text-xs">--font-sans</UiLabel>
          <UiButton
            v-if="FONT in overrides.shared"
            size="icon"
            variant="ghost"
            class="size-6"
            aria-label="Reset --font-sans"
            @click="setShared(FONT, '')"
          >
            <PhArrowCounterClockwise size="14" />
          </UiButton>
        </div>
        <UiInput
          id="kit-token-font"
          :model-value="overrides.shared[FONT] ?? base.light[FONT] ?? ''"
          class="h-8 px-2 font-mono text-xs"
          @change="setShared(FONT, ($event.target as HTMLInputElement).value)"
        />
        <UiLabel for="kit-token-font-url" class="text-xs">Font stylesheet URL (optional)</UiLabel>
        <UiInput
          id="kit-token-font-url"
          type="url"
          :model-value="overrides.fontUrl"
          placeholder="https://…/font.css"
          class="h-8 px-2 text-xs"
          :class="{ 'border-destructive': fontUrlInvalid }"
          :aria-invalid="fontUrlInvalid || undefined"
          @change="setFontUrl(($event.target as HTMLInputElement).value)"
        />
        <p v-if="fontUrlInvalid" class="text-xs text-destructive">
          A web address (http or https) only.
        </p>
      </section>
    </div>
  </aside>
</template>
