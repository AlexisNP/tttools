<script lang="ts" setup>
import { cn } from "@/lib/utils"
import { ghostHover } from "@/lib/interactive"

import { useSortable } from "@vueuse/integrations/useSortable"
import {
  MONTHS_MAX,
  MONTH_MAX_DAYS,
  MONTH_NAME_MAX,
  isRegularMonth,
  isValidMonthLength,
  type CalendarMonth,
  type CalendarMonthKind
} from "@@/models/CalendarMonth"

import { PhList, PhPlus, PhTrash } from "@phosphor-icons/vue"

/** The months in calendar order: a month's place in the list is its place in the year */
const model = defineModel<CalendarMonth[]>({ required: true })

/** Whether the calendar has weeks: only then can extra days be outside the week */
const props = defineProps<{
  hasWeeks?: boolean
}>()

/**
 * Input value for new month's name
 */
const monthName: Ref<string | undefined> = ref<string>()
const monthNameRef = ref<HTMLInputElement>()
const { focused: monthNameFocused } = useFocus(monthNameRef)
const validMonthNameDatatypes = ["string"]
const monthNameIsTaken = computed(() => model.value.find((m) => m.name === monthName.value))
const validMonthName = computed(
  () =>
    validMonthNameDatatypes.includes(typeof monthName.value) &&
    !!monthName.value?.trim() &&
    !monthNameIsTaken.value
)

/**
 * Input values for new month's kind and number of days
 */
const monthKind = ref<CalendarMonthKind>("month")
const monthDays: Ref<number | undefined> = ref<number>()
const monthDaysRef = ref<HTMLInputElement>()

const validMonthDays = computed(() =>
  isValidMonthLength({ kind: monthKind.value, days: monthDays.value })
)
const isFull = computed(() => model.value.length >= MONTHS_MAX)
const validNewMonth = computed(() => !isFull.value && validMonthDays.value && validMonthName.value)

/**
 * Add current month input data to the model list
 */
function addMonthToModel(): void {
  if (!validNewMonth.value || monthDays.value === undefined || !monthName.value) return

  // Create month object to add
  const monthToInsert: CalendarMonth = {
    name: monthName.value.trim(),
    days: monthDays.value,
    position: model.value.length,
    kind: monthKind.value,
    inWeek: true
  }

  model.value.push(monthToInsert)

  // Reset form state
  monthName.value = ""
  monthNameFocused.value = true
}

/**
 * Remove a specific month from the model
 *
 * @param index Index position of the month in the model
 */
function removeMonthFromModel(index: number) {
  if (isNaN(index)) return

  model.value.splice(index, 1)
}

/** A month becoming a regular month is always in the week */
function setKind(month: CalendarMonth, kind: CalendarMonthKind) {
  month.kind = kind
  if (kind === "month") month.inWeek = true
}

// Positions follow the list order, which is the calendar order (dragging reorders the list)
watch(
  () => [...model.value],
  (months) => {
    months.forEach((month, index) => {
      if (month.position !== index) month.position = index
    })
  },
  { immediate: true }
)

// Sortable setup
const monthSortableList = ref<HTMLElement | null>(null)
useSortable(monthSortableList, model.value, { animation: 150, handle: ".handle" })
</script>

<template>
  <div class="grid md:grid-cols-12 gap-4 items-center">
    <div class="md:col-span-3">
      <UiSelect v-model="monthKind">
        <UiSelectTrigger id="new-month-kind" :aria-label="$t('entity.calendar.months.newKind')">
          <UiSelectValue />
        </UiSelectTrigger>
        <UiSelectContent>
          <UiSelectItem value="month">{{ $t("entity.calendar.months.kindMonth") }}</UiSelectItem>
          <UiSelectItem value="extra">{{ $t("entity.calendar.months.kindExtra") }}</UiSelectItem>
        </UiSelectContent>
      </UiSelect>
    </div>
    <div class="md:col-span-4">
      <UiInput
        id="new-month-name"
        ref="monthNameRef"
        v-model="monthName"
        type="text"
        name="newMonthName"
        :placeholder="$t('entity.calendar.months.inputName')"
        :maxlength="MONTH_NAME_MAX"
        :aria-invalid="monthNameIsTaken || undefined"
      />
    </div>
    <div class="md:col-span-4">
      <UiInput
        id="new-month-days"
        ref="monthDaysRef"
        v-model="monthDays"
        type="number"
        name="newMonthName"
        :placeholder="$t('entity.calendar.months.daysNb')"
        min="0"
        :max="MONTH_MAX_DAYS"
        step="1"
      />
    </div>
    <div class="md:col-span-1">
      <UiButton
        size="icon-xs"
        class="rounded-full"
        :disabled="!validNewMonth"
        :aria-label="$t('entity.calendar.months.add')"
        @click.prevent="addMonthToModel"
      >
        <PhPlus size="16" />
      </UiButton>
    </div>
    <p class="md:col-span-full text-sm text-muted-foreground">
      {{ $t("entity.calendar.months.kindHint", { max: MONTH_MAX_DAYS }) }}
    </p>
    <p
      v-if="isFull"
      class="md:col-span-full text-sm text-muted-foreground"
      data-testid="months-full"
    >
      {{ $t("entity.calendar.months.full", { max: MONTHS_MAX }) }}
    </p>
    <div class="md:col-span-full">
      <div
        class="border border-border p-4 rounded-sm"
        :class="model.length ? 'md:grid md:grid-cols-12 md:gap-4 md:items-center' : ''"
      >
        <div v-if="model.length" class="hidden md:block col-span-1">
          <ul class="grid gap-y-4 justify-center">
            <li v-for="(m, i) in model" :key="`num-${m.name}`">
              <span
                class="inline-flex size-8 items-center justify-center rounded-full bg-secondary text-secondary-foreground font-bold text-sm"
              >
                {{ i + 1 }}
              </span>
            </li>
          </ul>
        </div>

        <div class="md:col-span-11">
          <ul
            ref="monthSortableList"
            class="grid gap-y-2"
            :class="model.length ? 'visible' : 'absolute invisible'"
            data-testid="month-list"
          >
            <template v-if="model.length">
              <li
                v-for="(m, i) in model"
                :key="m.name"
                class="grid md:grid-cols-12 gap-x-4 gap-y-1 md:items-center bg-muted rounded-md p-1"
              >
                <div
                  class="md:col-span-1 text-right duration-200 ease-out transition transform origin-top-right"
                >
                  <!-- Drag handle, for the mouse and touch only -->
                  <span
                    :class="
                      cn(
                        'handle inline-flex size-8 items-center justify-center rounded-full cursor-grab',
                        ghostHover
                      )
                    "
                    aria-hidden="true"
                  >
                    <PhList size="16" />
                  </span>
                </div>
                <div class="md:col-span-3">
                  <div class="font-bold md:pl-2 truncate">
                    {{ m.name }}
                  </div>
                </div>

                <div class="md:col-span-2 flex items-center gap-1">
                  <UiInput
                    :id="`month-days-n${i}`"
                    v-model="m.days"
                    class="h-8"
                    :aria-invalid="!isValidMonthLength(m) || undefined"
                    type="number"
                    :name="`monthDays-n${i}`"
                    :placeholder="$t('entity.calendar.months.daysNb')"
                    min="0"
                    :max="MONTH_MAX_DAYS"
                  />
                  <span class="shrink-0">{{ $t("entity.calendar.months.daysMaybePlural") }}</span>
                </div>

                <div class="md:col-span-3">
                  <UiSelect
                    :model-value="m.kind ?? 'month'"
                    @update:model-value="(kind) => setKind(m, kind as CalendarMonthKind)"
                  >
                    <UiSelectTrigger
                      class="h-8"
                      :aria-label="$t('entity.calendar.months.kind', { month: m.name })"
                      data-testid="month-kind"
                    >
                      <UiSelectValue />
                    </UiSelectTrigger>
                    <UiSelectContent>
                      <UiSelectItem value="month">
                        {{ $t("entity.calendar.months.kindMonth") }}
                      </UiSelectItem>
                      <UiSelectItem value="extra">
                        {{ $t("entity.calendar.months.kindExtra") }}
                      </UiSelectItem>
                    </UiSelectContent>
                  </UiSelect>
                </div>

                <div class="md:col-span-2 flex items-center gap-2 px-2 md:px-0">
                  <template v-if="props.hasWeeks && !isRegularMonth(m)">
                    <UiCheckbox
                      :id="`month-outside-week-n${i}`"
                      :model-value="m.inWeek === false"
                      :aria-label="$t('entity.calendar.months.outsideWeekShort')"
                      data-testid="month-outside-week"
                      @update:model-value="(outside) => (m.inWeek = !outside)"
                    />
                    <UiLabel :for="`month-outside-week-n${i}`" class="text-xs">
                      {{ $t("entity.calendar.months.outsideWeekShort") }}
                    </UiLabel>
                  </template>
                </div>

                <div class="md:col-start-12">
                  <UiTooltipProvider>
                    <UiTooltip>
                      <UiTooltipTrigger as-child>
                        <UiButton
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          class="rounded-full"
                          :aria-label="$t('entity.calendar.months.deleteOne', { month: m.name })"
                          @click="removeMonthFromModel(i)"
                        >
                          <PhTrash size="16" />
                        </UiButton>
                      </UiTooltipTrigger>
                      <UiTooltipContent>
                        <p>
                          {{ $t("entity.calendar.months.deleteOne", { month: m.name }) }}
                        </p>
                      </UiTooltipContent>
                    </UiTooltip>
                  </UiTooltipProvider>
                </div>
              </li>
            </template>
          </ul>
        </div>
        <template v-if="!model.length">
          <p class="col-span-12 text-lg text-center italic text-muted-foreground">
            {{ $t("entity.calendar.months.none") }}
          </p>
        </template>
      </div>
      <FieldError
        v-if="model.length && !model.some(isRegularMonth)"
        class="mt-2"
        data-testid="needs-regular-month"
      >
        {{ $t("entity.calendar.months.needsRegular") }}
      </FieldError>
    </div>
  </div>
</template>
