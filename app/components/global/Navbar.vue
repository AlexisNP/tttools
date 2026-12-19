<script setup lang="ts">
import { cn } from "@/lib/utils"
import { focusRing, navLink } from "@/lib/interactive"
import { publicLinks } from "@/lib/publicLinks"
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
        <ThemeToggle />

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
