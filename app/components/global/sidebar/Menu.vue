<script setup lang="ts">
import { PanelsLeftBottom } from "@lucide/vue"
</script>

<template>
  <menu class="min-w-32 pt-16 flex flex-col gap-0.5">
    <li class="w-full">
      <UiButton variant="ghost" size="sm" class="h-8 gap-1.5 w-full justify-start" as-child>
        <NuxtLink to="/my" active-class="active-link" exact-active-class="exact-link">
          <PanelsLeftBottom :size="18" />

          <span class="text-[.9em]">
            {{ $t("ui.sidebarMenu.projects") }}
          </span>
        </NuxtLink>
      </UiButton>
    </li>
  </menu>
</template>

<style lang="scss" scoped>
/*
  Scoped (unlayered) CSS beats Tailwind utilities, so the hover is restated here.
  Section containing the current page: neutral surface, ghost hover.
*/
.active-link {
  color: var(--color-secondary-foreground);
  background-color: var(--color-secondary);

  &:hover {
    color: var(--color-primary-foreground);
    background-color: color-mix(in srgb, var(--color-primary) 70%, transparent);
  }
}

/* Current page: solid green, like the active tab */
.exact-link,
.exact-link:hover {
  color: var(--color-primary-foreground);
  background-color: var(--color-primary);
  cursor: initial;
}
</style>
