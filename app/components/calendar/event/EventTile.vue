<script lang="ts" setup>
import { PhEyeSlash } from "@phosphor-icons/vue"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import { isPrivateEvent } from "@@/models/Category"

const { event, as = "div" } = defineProps<{
  event: CalendarEvent
  as?: "div" | "button"
}>()

const TITLE_LIMIT = 50

const isModerated = computed(() => !!event.moderation?.hiddenAt)
const title = computed(() =>
  event.title.length <= TITLE_LIMIT ? event.title : `${event.title.slice(0, TITLE_LIMIT)}…`
)
</script>

<template>
  <component
    :is="as"
    class="event-button text-2xs md:text-xs font-medium h-6 px-1.25 md:px-2 block w-full text-left rounded-sm grain"
    :class="[
      `element-${event.category?.color ?? 'none'}`,
      {
        'pointer-events-none': as === 'div',
        'is-hidden': isPrivateEvent(event) && !isModerated,
        'is-moderated': isModerated
      }
    ]"
  >
    <!-- One line: a multi-day bar has room for the whole title, a single day gets "…" -->
    <div v-if="isModerated" class="flex items-center gap-1">
      <PhEyeSlash size="12" weight="bold" class="shrink-0" aria-hidden="true" />
      <span class="truncate leading-5">{{ title }}</span>
      <span class="sr-only">{{ $t("moderationNotice.hidden.event") }}</span>
    </div>
    <div v-else class="truncate leading-5">
      {{ title }}
    </div>
  </component>
</template>
