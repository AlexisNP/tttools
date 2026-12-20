<script setup lang="ts">
import { PhShieldCheck } from "@phosphor-icons/vue"
import type { ModerationSummary } from "@@/models/Moderation"
import { cn } from "@/lib/utils"
import { focusRing, ghostHover, sidebarLink } from "@/lib/interactive"
import {
  MODERATION_SECTIONS,
  MODERATION_SECTION_PATHS,
  moderationSection,
  moderationSectionCount,
  type ModerationSection
} from "../../utils/moderationSections"

const props = defineProps<{
  summary?: ModerationSummary
  current?: ModerationSection | null
}>()

const route = useRoute()
const { data } = props.summary ? { data: computed(() => props.summary) } : useModerationSummary()

const currentSection = computed(() =>
  props.current !== undefined ? props.current : moderationSection(route.path)
)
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
    <ul
      :aria-label="$t('admin.sectionsLabel')"
      class="mt-0.5 ml-[18px] flex flex-col gap-0.5 border-l border-border"
    >
      <li v-for="section in MODERATION_SECTIONS" :key="section">
        <NuxtLink
          :to="MODERATION_SECTION_PATHS[section]"
          :aria-current="currentSection === section ? 'page' : undefined"
          :class="
            cn(
              '-ml-px flex h-8 items-center gap-2 rounded-r-sm pr-2 pl-3.5 text-sm',
              sidebarLink,
              currentSection === section && 'font-medium',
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
  </li>
</template>
