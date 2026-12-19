<script setup lang="ts">
import { cn } from "@/lib/utils"
import { focusRing, navLink } from "@/lib/interactive"
import { publicLinks } from "@/lib/publicLinks"
import { PhBrowser, PhMoon, PhSun } from "@phosphor-icons/vue"

const colorMode = useColorMode()

const themes = [
  { value: "dark", label: "ui.dark", icon: PhMoon },
  { value: "light", label: "ui.light", icon: PhSun },
  { value: "system", label: "ui.system", icon: PhBrowser }
] as const

const themeIndex = computed(() =>
  Math.max(
    0,
    themes.findIndex((theme) => theme.value === colorMode.preference)
  )
)
const currentTheme = computed(() => themes[themeIndex.value]!)

function cycleTheme() {
  colorMode.preference = themes[(themeIndex.value + 1) % themes.length]!.value
}
</script>

<template>
  <header
    role="banner"
    class="sticky top-0 z-50 border-b border-border px-4 py-4 backdrop-blur md:px-14"
  >
    <div class="flex items-center justify-between gap-4">
      <div class="flex justify-start md:flex-1">
        <Mark to="/" compact :aria-label="$t('ui.markHome')" />
      </div>

      <nav class="md:flex-1">
        <menu class="flex items-center justify-center gap-4 text-sm">
          <li v-for="link in publicLinks" :key="link.to">
            <NuxtLink :to="link.to" :class="cn('block p-1', navLink, focusRing)">
              {{ $t(link.label) }}
            </NuxtLink>
          </li>
        </menu>
      </nav>

      <div class="flex justify-end md:flex-1 gap-2">
        <ClientOnly>
          <UiButton
            size="icon-xs"
            variant="outline"
            :aria-label="`${$t('ui.sidebarMenu.appearance')}: ${$t(currentTheme.label)}`"
            :title="`${$t('ui.sidebarMenu.appearance')}: ${$t(currentTheme.label)}`"
            data-testid="navbar-theme-toggle"
            class="border-current/30 hover:bg-current/15 active:bg-current/30"
            @click="cycleTheme"
          >
            <component :is="currentTheme.icon" size="16" />
          </UiButton>

          <template #fallback>
            <div class="size-7" aria-hidden="true" />
          </template>
        </ClientOnly>

        <UserDashboardLink size="xs" />
      </div>
    </div>
  </header>
</template>

<style scoped>
header {
  background-color: color-mix(in srgb, var(--color-background) 75%, transparent);
}
</style>
