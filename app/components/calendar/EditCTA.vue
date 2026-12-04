<script lang="ts" setup>
import { PhPencilSimple } from "@phosphor-icons/vue"

const { toggleEditCalendar } = useCalendar()
</script>

<template>
  <UiTooltipProvider :delay-duration="250">
    <UiTooltip>
      <UiTooltipTrigger as-child>
        <UiButton
          variant="secondary"
          size="icon"
          :aria-label="$t('entity.calendar.editCalendar')"
          data-testid="edit-calendar"
          @click="toggleEditCalendar(true)"
        >
          <PhPencilSimple size="20" weight="light" />
        </UiButton>
      </UiTooltipTrigger>
      <UiTooltipContent>
        <p>
          {{ $t("entity.calendar.editCalendar") }}
        </p>
      </UiTooltipContent>
    </UiTooltip>
  </UiTooltipProvider>
</template>
