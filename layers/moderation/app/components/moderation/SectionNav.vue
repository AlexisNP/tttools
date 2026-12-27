<script setup lang="ts">
import { cn } from "@/lib/utils"
import { tabList, tabTrigger } from "@/lib/interactive"
import {
  MODERATION_SECTION_PATHS,
  moderationSection,
  moderationSectionCount,
  visibleModerationSections
} from "../../utils/moderationSections"

const route = useRoute()
const user = useSupabaseUser()
const { data } = useModerationSummary()

const sections = computed(() =>
  visibleModerationSections(user.value?.user_role as string | undefined)
)

const current = computed(() => moderationSection(route.path))

const nav = useTemplateRef<HTMLElement>("nav")

onMounted(() => {
  const link = nav.value?.querySelector<HTMLElement>('[aria-current="page"]')
  if (!nav.value || !link) return
  nav.value.scrollLeft = link.offsetLeft - (nav.value.clientWidth - link.offsetWidth) / 2
})
</script>

<template>
  <nav
    ref="nav"
    :aria-label="$t('admin.sectionsNav')"
    :class="
      cn(tabList, 'relative flex max-w-full justify-start self-start overflow-x-auto md:w-fit')
    "
    data-testid="moderation-sections"
  >
    <NuxtLink
      v-for="section in sections"
      :key="section"
      :to="MODERATION_SECTION_PATHS[section]"
      :aria-current="current === section ? 'page' : undefined"
      :class="cn(tabTrigger, 'flex-none')"
      :data-testid="`moderation-section-${section}`"
    >
      {{ $t(`admin.sections.${section}`) }}
      <CountBadge
        v-if="moderationSectionCount(section, data)"
        :count="moderationSectionCount(section, data)!"
        inline
      />
    </NuxtLink>
  </nav>
</template>
