<script lang="ts" setup>
import { PhLinkBreak } from "@phosphor-icons/vue"

/** The calendar header's way to the orphaned events page, while there are events to salvage */
const { t } = useI18n()
const { activeCalendar, orphanedEvents, brokenEvents } = storeToRefs(useCalendar())

const count = computed(() => orphanedEvents.value.length + brokenEvents.value.length)
const label = computed(() => t("entity.calendar.orphans.open", { count: count.value }, count.value))
</script>

<template>
  <UiTooltipProvider v-if="count > 0 && activeCalendar" :delay-duration="250">
    <UiTooltip>
      <UiTooltipTrigger as-child>
        <UiButton
          variant="secondary"
          size="icon"
          class="relative"
          as-child
          :aria-label="label"
          data-testid="calendar-orphans"
        >
          <NuxtLink :to="`/my/calendars/${activeCalendar.id}/orphans`">
            <PhLinkBreak size="20" weight="light" />
            <span
              class="absolute -top-1.5 -right-1.5 grid place-items-center min-w-5 h-5 px-1 rounded-full bg-amber-500 text-black text-xs font-bold tabular-nums"
              aria-hidden="true"
            >
              {{ count }}
            </span>
          </NuxtLink>
        </UiButton>
      </UiTooltipTrigger>
      <UiTooltipContent>
        <p>{{ label }}</p>
      </UiTooltipContent>
    </UiTooltip>
  </UiTooltipProvider>
</template>
