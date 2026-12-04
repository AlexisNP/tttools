<script setup lang="ts">
import { breakpointsTailwind } from "@vueuse/core"
import { ghostOpen, selectedText } from "@/lib/interactive"
import { useCalendar } from "@/stores/CalendarStore"
import {
  PhCalendarBlank,
  PhCheckCircle,
  PhDotsThreeVertical,
  PhGear,
  PhPencilSimple
} from "@phosphor-icons/vue"

const breakpoints = useBreakpoints(breakpointsTailwind)

const { currentConfig, viewTypeOptions, getViewTypeTitle, setViewType, toggleEditCalendar } =
  useCalendar()
const { isReadOnly } = storeToRefs(useCalendar())
const viewTypeTitle = computed(() => getViewTypeTitle(currentConfig.viewType))
</script>

<template>
  <UiDropdownMenu>
    <UiDropdownMenuTrigger as-child>
      <UiButton
        variant="secondary"
        size="icon"
        :class="ghostOpen"
        :aria-label="$t('entity.calendar.seeOptions')"
      >
        <PhGear class="max-md:hidden" size="20" weight="fill" />
        <PhDotsThreeVertical class="md:hidden" size="26" weight="bold" />
      </UiButton>
    </UiDropdownMenuTrigger>

    <UiDropdownMenuContent
      :side="'bottom'"
      :align="'start'"
      :side-offset="10"
      :align-offset="25"
      :collision-padding="20"
      class="text-right"
    >
      <UiDropdownMenuArrow />
      <UiDropdownMenuLabel>
        {{ $t("entity.calendar.seeOptions") }}
      </UiDropdownMenuLabel>

      <UiDropdownMenuItem
        v-if="!breakpoints.md.value && !isReadOnly"
        class="flex gap-[1ch] justify-end items-center"
        data-testid="options-edit-calendar"
        @click="toggleEditCalendar(true)"
      >
        {{ $t("entity.calendar.editCalendar") }}

        <PhPencilSimple size="18" />
      </UiDropdownMenuItem>

      <UiDropdownMenuSub>
        <UiDropdownMenuSubTrigger arrow-direction="left" class="rounded-none">
          <span class="flex gap-[1ch] justify-end items-center">
            {{ $t("ui.displayMode") }}

            <PhCalendarBlank size="18" weight="fill" />
          </span>
        </UiDropdownMenuSubTrigger>
        <UiDropdownMenuPortal>
          <UiDropdownMenuSubContent>
            <UiDropdownMenuItem
              v-for="option in viewTypeOptions"
              :key="option"
              class="flex gap-[.5ch] items-center rounded-none transition-colors"
              :class="{ [selectedText]: viewTypeTitle === getViewTypeTitle(option) }"
              @click="setViewType(option)"
            >
              <PhCheckCircle
                v-if="viewTypeTitle === getViewTypeTitle(option)"
                size="20"
                weight="fill"
              />

              {{ getViewTypeTitle(option) }}
            </UiDropdownMenuItem>
          </UiDropdownMenuSubContent>
        </UiDropdownMenuPortal>
      </UiDropdownMenuSub>
    </UiDropdownMenuContent>
  </UiDropdownMenu>
</template>
