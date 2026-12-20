<script setup lang="ts">
import { PhBrowser, PhMoon, PhSun } from "@phosphor-icons/vue"
import { buttonVariants, type ButtonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type ThemePreference = "dark" | "light" | "system"

const { size = "icon-xs" } = defineProps<{
  size?: Extract<ButtonVariants["size"], `icon${string}`>
}>()

const model = defineModel<ThemePreference>()

const colorMode = useColorMode()

const themes = [
  { value: "dark", label: "ui.dark", icon: PhMoon },
  { value: "light", label: "ui.light", icon: PhSun },
  { value: "system", label: "ui.system", icon: PhBrowser }
] as const

const preference = computed(() => model.value ?? colorMode.preference)

const themeIndex = computed(() =>
  Math.max(
    0,
    themes.findIndex((theme) => theme.value === preference.value)
  )
)
const currentTheme = computed(() => themes[themeIndex.value]!)
const iconSize = computed(() => (size === "icon" ? 20 : 16))

function cycleTheme() {
  const next = themes[(themeIndex.value + 1) % themes.length]!.value
  if (model.value === undefined) colorMode.preference = next
  else model.value = next
}

const buttonClass = "border-current/30 hover:bg-current/15 active:bg-current/30"
</script>

<template>
  <ClientOnly>
    <UiButton
      :size
      variant="outline"
      :aria-label="`${$t('ui.sidebarMenu.appearance')}: ${$t(currentTheme.label)}`"
      :title="`${$t('ui.sidebarMenu.appearance')}: ${$t(currentTheme.label)}`"
      data-testid="theme-toggle"
      :class="buttonClass"
      @click="cycleTheme"
    >
      <component :is="currentTheme.icon" :size="iconSize" />
    </UiButton>

    <template #fallback>
      <span
        aria-hidden="true"
        :class="cn(buttonVariants({ variant: 'outline', size }), buttonClass, 'invisible')"
      />
    </template>
  </ClientOnly>
</template>
