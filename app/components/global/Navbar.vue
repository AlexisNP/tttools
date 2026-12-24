<script setup lang="ts">
import { onKeyStroke, useElementSize } from "@vueuse/core"
import { cn } from "@/lib/utils"
import { focusRing, navLink } from "@/lib/interactive"
import { publicLinks } from "@/lib/publicLinks"

const open = defineModel<boolean>("open", { default: false })
const languageOpen = ref(false)

const route = useRoute()
const { isMd } = useScreen()

const header = useTemplateRef("header")
const menuButton = useTemplateRef("menuButton")
const { height } = useElementSize(header, undefined, { box: "border-box" })

const panelId = useId()

watch(
  () => route.fullPath,
  () => (open.value = false)
)

watch(isMd, (wide) => {
  if (wide) open.value = false
})

onKeyStroke("Escape", () => {
  if (!open.value || languageOpen.value) return
  open.value = false
  menuButton.value?.$el?.focus()
})
</script>

<template>
  <header
    ref="header"
    role="banner"
    :data-open="open ? '' : undefined"
    :style="{ '--navbar-height': `${height}px` }"
    class="@container sticky top-0 z-50 border-b border-border py-4 backdrop-blur"
  >
    <div class="flex items-center justify-between gap-4 px-4 @3xl:px-14">
      <div class="flex justify-start @3xl:flex-1">
        <Mark to="/" compact :aria-label="$t('ui.markHome')" />
      </div>

      <nav class="@max-3xl:hidden @3xl:flex-1">
        <menu class="flex items-center justify-center gap-4 text-sm">
          <li v-for="link in publicLinks" :key="link.to">
            <NuxtLink :to="link.to" :class="cn('block p-1', navLink, focusRing)">
              {{ $t(link.label) }}
            </NuxtLink>
          </li>
        </menu>
      </nav>

      <div class="flex justify-end gap-2 @3xl:flex-1">
        <ThemeToggle />

        <LanguageMenu v-model:open="languageOpen" />

        <UserDashboardLink size="xs" class="@max-3xl:hidden" />

        <NavbarMenuButton
          ref="menuButton"
          :open
          :aria-controls="panelId"
          class="@3xl:hidden"
          @click="open = !open"
        />
      </div>
    </div>

    <Transition
      enter-active-class="transition-opacity duration-120 motion-reduce:transition-none"
      leave-active-class="transition-opacity duration-120 motion-reduce:transition-none"
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
    >
      <div
        v-show="open"
        :id="panelId"
        data-testid="navbar-menu"
        class="grain absolute inset-x-0 top-[calc(100%+1px)] h-[calc(var(--navbar-viewport,100dvh)-var(--navbar-height))] overflow-y-auto overscroll-contain bg-background px-4 py-6 @3xl:hidden"
      >
        <nav :aria-label="$t('ui.navbar.menu')" class="grid gap-6">
          <ul class="divide-y divide-border border-b border-border">
            <li v-for="link in publicLinks" :key="link.to">
              <NuxtLink
                :to="link.to"
                :class="['block py-3 font-display text-section', navLink, focusRing]"
              >
                {{ $t(link.label) }}
              </NuxtLink>
            </li>
          </ul>

          <UserDashboardLink class="w-full" />
        </nav>
      </div>
    </Transition>
  </header>
</template>

<style scoped>
header {
  background-color: color-mix(in srgb, var(--color-background) 75%, transparent);
}

header[data-open] {
  background-color: var(--color-background);
}
</style>
