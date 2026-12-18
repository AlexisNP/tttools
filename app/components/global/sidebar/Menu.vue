<script setup lang="ts">
import { PhLayout } from "@phosphor-icons/vue"
import { cn } from "@/lib/utils"
import { focusRing, sidebarLink } from "@/lib/interactive"
</script>

<template>
  <menu class="min-w-32 flex flex-col gap-0.5">
    <li class="w-full">
      <!-- A page inside the section (a calendar, a world) keeps the link in ink, without the rule -->
      <NuxtLink
        to="/my"
        active-class="text-foreground"
        :class="
          cn(
            'flex h-8 w-full items-center gap-1.5 rounded-r-sm px-2 text-sm',
            sidebarLink,
            focusRing
          )
        "
      >
        <PhLayout :size="18" />
        {{ $t("ui.sidebarMenu.projects") }}
      </NuxtLink>
    </li>
  </menu>
</template>
