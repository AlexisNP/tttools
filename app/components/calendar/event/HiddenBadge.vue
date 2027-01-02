<script lang="ts" setup>
import { PhEye } from "@phosphor-icons/vue"
import type { CalendarEvent } from "@@/models/CalendarEvent"

defineOptions({ inheritAttrs: false })

const { event } = defineProps<{ event: CalendarEvent }>()

const privateCategoriesText = usePrivateCategoriesText()
</script>

<template>
  <UiTooltipProvider :delay-duration="250">
    <UiTooltip>
      <UiTooltipTrigger as-child>
        <UiBadge class="flex gap-1" v-bind="$attrs">
          <PhEye size="16" weight="fill" /> {{ $t("entity.calendar.event.isHidden") }}
        </UiBadge>
      </UiTooltipTrigger>
      <UiTooltipContent>
        <p data-testid="private-reason">
          {{
            event.hidden
              ? $t("entity.calendar.event.hiddenTooltip")
              : privateCategoriesText(event, "hiddenByCategoryTooltip")
          }}
        </p>
      </UiTooltipContent>
    </UiTooltip>
  </UiTooltipProvider>
</template>
