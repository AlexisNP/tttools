<script setup lang="ts">
import type { ModerationSummary } from "@@/models/Moderation"
import { cn } from "@/lib/utils"
import { focusRing, sidebarLink } from "@/lib/interactive"
import {
  MODERATION_SECTION_PATHS,
  moderationSectionCount,
  visibleModerationSections,
  type ModerationSection
} from "../../utils/moderationSections"

const props = defineProps<{
  summary?: ModerationSummary
  current: ModerationSection | null
}>()

const user = useSupabaseUser()
const sections = computed(() =>
  visibleModerationSections(user.value?.user_role as string | undefined)
)

const { data } = props.summary ? { data: computed(() => props.summary) } : useModerationSummary()
</script>

<template>
  <ul
    :aria-label="$t('admin.sectionsLabel')"
    class="mt-0.5 ml-[18px] flex flex-col gap-0.5 border-l border-border"
  >
    <li v-for="section in sections" :key="section">
      <NuxtLink
        :to="MODERATION_SECTION_PATHS[section]"
        :aria-current="current === section ? 'page' : undefined"
        :class="
          cn(
            '-ml-px flex h-8 items-center gap-2 rounded-r-sm pr-2 pl-3.5 text-sm',
            sidebarLink,
            current === section && 'font-medium',
            focusRing
          )
        "
        :data-testid="`moderation-sidebar-${section}`"
      >
        {{ $t(`admin.sections.${section}`) }}
        <span
          v-if="moderationSectionCount(section, data)"
          class="ml-auto text-xs font-normal text-muted-foreground"
        >
          {{ moderationSectionCount(section, data) }}
        </span>
      </NuxtLink>
    </li>
  </ul>
</template>
