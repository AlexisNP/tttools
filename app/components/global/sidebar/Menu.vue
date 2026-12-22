<script setup lang="ts">
import { PhCompass, PhHouse, PhInfo, PhLayout } from "@phosphor-icons/vue"
import { cn } from "@/lib/utils"
import { focusRing, sidebarLink } from "@/lib/interactive"
import { publicLinks } from "@/lib/publicLinks"
import { canModerate } from "@@/models/Moderation"

const user = useSupabaseUser()
const isModerator = computed(() => canModerate(user.value?.user_role as string | undefined))

const route = useRoute()
const inProjects = computed(() => /^\/my(\/|$)/.test(route.path))

const publicIcons = { "/": PhHouse, "/explore": PhCompass, "/about": PhInfo }
const linkClass = cn(
  "flex h-8 w-full items-center gap-1.5 rounded-r-sm px-2 text-sm",
  sidebarLink,
  focusRing
)
</script>

<template>
  <menu class="min-w-32 flex flex-col gap-0.5">
    <li v-for="link in publicLinks" :key="link.to" class="w-full">
      <NuxtLink :to="link.to" :class="linkClass">
        <component :is="publicIcons[link.to]" :size="18" />
        {{ $t(link.label) }}
      </NuxtLink>
    </li>
    <li class="w-full">
      <!-- A page inside the section (a calendar, a world) keeps the link in ink, without the rule -->
      <NuxtLink to="/my" :class="cn(linkClass, inProjects && 'text-foreground')">
        <PhLayout :size="18" />
        {{ $t("ui.sidebarMenu.projects") }}
      </NuxtLink>
    </li>
    <ModerationSidebarLink v-if="isModerator" />
  </menu>
</template>
