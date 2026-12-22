<script setup lang="ts">
import { PhShieldCheck } from "@phosphor-icons/vue"
import type { ModerationSummary } from "@@/models/Moderation"
import { cn } from "@/lib/utils"
import { focusRing, ghostHover } from "@/lib/interactive"
import {
  MODERATION_SECTION_PATHS,
  moderationSection,
  type ModerationSection
} from "../../utils/moderationSections"

const {
  summary,
  current,
  expanded = undefined
} = defineProps<{
  summary?: ModerationSummary
  current?: ModerationSection | null
  expanded?: boolean
}>()

const route = useRoute()
const currentSection = computed(() =>
  current !== undefined ? current : moderationSection(route.path)
)
const showSections = computed(() => expanded ?? currentSection.value !== null)
</script>

<template>
  <li class="w-full" data-testid="moderation-sidebar">
    <NuxtLink v-slot="{ href, navigate }" :to="MODERATION_SECTION_PATHS.overview" custom>
      <a
        :href="href ?? undefined"
        :class="
          cn(
            'flex h-8 w-full items-center gap-1.5 rounded-r-sm border-l-2 border-transparent px-2 text-sm font-medium text-foreground transition-colors',
            ghostHover,
            focusRing
          )
        "
        @click="navigate"
      >
        <PhShieldCheck :size="18" aria-hidden="true" />
        {{ $t("admin.title") }}
      </a>
    </NuxtLink>
    <ModerationSidebarSections v-if="showSections" :summary :current="currentSection" />
  </li>
</template>
