<script lang="ts" setup>
const { defaultDate, jumpToDefaultDate, getFormattedDateTitle, currentDate } = useCalendar()

const defaultDateFormatted: string = getFormattedDateTitle(defaultDate, true)

const buttonDisabledState: ComputedRef<boolean> = computed<boolean>(() => {
  return (
    currentDate.currentMonth === defaultDate.month && currentDate.currentYear === defaultDate.year
  )
})
</script>

<template>
  <!-- Its menu item is hidden below md (Menu.vue), so only the md variant is rendered -->
  <UiTooltipProvider :delay-duration="250">
    <UiTooltip>
      <UiTooltipTrigger as-child>
        <UiButton variant="secondary" :disabled="buttonDisabledState" @click="jumpToDefaultDate">
          <span>
            {{ $t("entity.calendar.date.today") }}
          </span>
        </UiButton>
      </UiTooltipTrigger>
      <UiTooltipContent>
        <p>{{ defaultDateFormatted }}</p>
      </UiTooltipContent>
    </UiTooltip>
  </UiTooltipProvider>
</template>
