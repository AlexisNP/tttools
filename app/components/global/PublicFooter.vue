<script setup lang="ts">
import { cn } from "@/lib/utils"
import { focusRing, navLink } from "@/lib/interactive"
import { footerLinks } from "@/lib/publicLinks"
</script>

<template>
  <footer class="px-4 pt-12 pb-6 md:px-14" data-testid="public-footer">
    <Ridge variant="foot" class="max-w-md mask-r-from-60%" />
    <div
      class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-foreground pt-3 text-caption text-muted-foreground"
    >
      <p>{{ $t("footer.line") }}</p>
      <nav :aria-label="$t('footer.nav')">
        <ul class="flex flex-wrap gap-x-4 gap-y-1">
          <li v-for="link in footerLinks" :key="link.to">
            <NuxtLink :to="link.to" :class="cn('block p-1', navLink, focusRing)">
              {{ $t(link.label) }}
            </NuxtLink>
          </li>
        </ul>
      </nav>
    </div>
  </footer>
</template>
