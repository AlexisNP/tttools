<script lang="ts" setup>
import { useSortable } from "@vueuse/integrations/useSortable"
import { PhList, PhPlus, PhTrash } from "@phosphor-icons/vue"
import { WEEK_MAX_DAYS, WEEK_MIN_DAYS } from "@@/models/CalendarConfig"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import type { LeapRule } from "@@/models/LeapRule"
import type { Era } from "@@/models/Era"
import { calendarFrame, weekdayOf, weekStartFromToday } from "#shared/utils/calendar"

/**
 * A calendar's weeks: its weekday names, in order, and which weekday today is. The GM picks
 * today's weekday rather than year 0's, which means little to them; `weekStart` (the weekday
 * year 0 starts on) follows from it, and keeps today on the same weekday when the list, today
 * or the months change.
 */
const weekdays = defineModel<string[]>("weekdays", { required: true })
const weekStart = defineModel<number>("weekStart", { required: true })

const props = defineProps<{
  /** The calendar's today */
  today: RPGDate
  /** The calendar's months, in calendar order (a date's month is its index here) */
  months: CalendarMonth[]
  leapRules?: LeapRule[]
  /** The form's eras, months by index: years they end early have fewer weekdays */
  eras?: Era[]
}>()

const frame = computed(() => calendarFrame(props.months, props.leapRules, props.eras))

const { t } = useI18n()

const weekLength = computed(() => weekdays.value.length)

/** Index of today's weekday: what the GM chooses */
const todayWeekday = ref(
  weekLength.value
    ? (weekdayOf(props.today, frame.value, weekLength.value, weekStart.value ?? 0) ?? 0)
    : 0
)

// Keep today on the same weekday when the list changes: follow its name when it moves, keep
// its place when it is renamed, and take the next one when it is removed
watch(
  () => [...weekdays.value],
  (list, previous) => {
    const name = previous[todayWeekday.value]
    const moved = name === undefined ? -1 : list.indexOf(name)
    todayWeekday.value =
      moved >= 0 ? moved : Math.min(todayWeekday.value, Math.max(0, list.length - 1))
  }
)

// The stored start weekday follows from today's weekday (0 without weeks)
watch(
  [todayWeekday, weekLength, () => ({ ...props.today }), frame],
  () => {
    weekStart.value = weekLength.value
      ? weekStartFromToday(props.today, todayWeekday.value, frame.value, weekLength.value)
      : 0
  },
  { immediate: true, deep: true }
)

/** The weekday select works with strings */
const todayWeekdayValue = computed({
  get: () => String(todayWeekday.value),
  set: (value: string) => (todayWeekday.value = Number(value))
})

/** Today, as the form has it ("23 Farene 3209") */
const todayText = computed(
  () =>
    `${props.today.day} ${frame.value.months[Number(props.today.month)]?.name ?? ""} ${props.today.year}`
)

/**
 * Adding a weekday
 */
const newName = ref("")
const newNameInput = ref<HTMLInputElement>()
const { focused: newNameFocused } = useFocus(newNameInput)
const trimmedNewName = computed(() => newName.value.trim())
const isFull = computed(() => weekLength.value >= WEEK_MAX_DAYS)
const newNameIsTaken = computed(() => weekdays.value.includes(trimmedNewName.value))
const canAdd = computed(
  () => trimmedNewName.value.length > 0 && !newNameIsTaken.value && !isFull.value
)

function addWeekday() {
  if (!canAdd.value) return
  weekdays.value.push(trimmedNewName.value)
  newName.value = ""
  newNameFocused.value = true
}

function removeWeekday(index: number) {
  weekdays.value.splice(index, 1)
}

/** Blank names, and names used twice (each weekday must be told apart) */
const isInvalidName = (name: string, index: number) =>
  !name.trim() || weekdays.value.findIndex((other) => other.trim() === name.trim()) !== index

// Reordering by drag and drop
const list = ref<HTMLElement | null>(null)
useSortable(list, weekdays, { animation: 150, handle: ".handle" })
</script>

<template>
  <div class="grid gap-4">
    <p class="text-sm text-muted-foreground">
      {{ t("entity.calendar.weeks.description") }}
    </p>

    <div class="flex gap-2 items-center">
      <UiInput
        id="new-weekday-name"
        ref="newNameInput"
        v-model="newName"
        type="text"
        name="newWeekdayName"
        maxlength="64"
        :disabled="isFull"
        :placeholder="t('entity.calendar.weeks.inputName')"
        :class="{ 'border-red-600': newNameIsTaken }"
        @keydown.enter.prevent="addWeekday"
      />
      <UiButton
        type="button"
        size="icon"
        class="rounded-full size-8 shrink-0"
        :disabled="!canAdd"
        :aria-label="t('entity.calendar.weeks.add')"
        @click="addWeekday"
      >
        <PhPlus size="17" />
      </UiButton>
    </div>

    <div class="border border-border p-2 md:p-4 rounded-sm">
      <ol
        ref="list"
        class="grid gap-y-2"
        :class="weekLength ? 'visible' : 'absolute invisible'"
        data-testid="weekday-list"
      >
        <li
          v-for="(name, index) in weekdays"
          :key="`weekday-${index}`"
          class="flex p-1 gap-2 items-center text-slate-900 bg-slate-200 rounded-md pr-1"
        >
          <UiButton
            type="button"
            variant="ghost"
            size="icon"
            class="handle rounded-full size-8 shrink-0 cursor-grab"
            :aria-label="t('entity.calendar.weeks.move', { weekday: name })"
          >
            <PhList size="17" />
          </UiButton>
          <span class="w-5 shrink-0 text-sm font-bold text-center">{{ index + 1 }}</span>
          <UiInput
            v-model="weekdays[index]"
            type="text"
            maxlength="64"
            class="h-8 bg-transparent border-none font-bold"
            :class="{ 'text-red-700': isInvalidName(name, index) }"
            :aria-label="t('entity.calendar.weeks.rename', { weekday: name })"
          />
          <UiButton
            type="button"
            variant="ghost"
            size="icon"
            class="rounded-full size-8 shrink-0"
            :aria-label="t('entity.calendar.weeks.deleteOne', { weekday: name })"
            @click="removeWeekday(index)"
          >
            <PhTrash size="17" />
          </UiButton>
        </li>
      </ol>

      <p v-if="!weekLength" class="text-center italic text-muted-foreground">
        {{ t("entity.calendar.weeks.none") }}
      </p>
    </div>

    <p v-if="weekLength > 0 && weekLength < WEEK_MIN_DAYS" class="text-sm text-destructive">
      {{ t("entity.calendar.weeks.tooShort", { min: WEEK_MIN_DAYS }) }}
    </p>
    <p v-else-if="isFull" class="text-sm text-muted-foreground">
      {{ t("entity.calendar.weeks.full", { max: WEEK_MAX_DAYS }) }}
    </p>

    <div v-if="weekLength >= WEEK_MIN_DAYS" class="grid gap-2">
      <UiLabel for="today-weekday">{{ t("entity.calendar.weeks.todayIs") }}</UiLabel>
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
        <UiSelect v-model="todayWeekdayValue">
          <UiSelectTrigger id="today-weekday" class="w-auto min-w-40 h-9">
            <UiSelectValue />
          </UiSelectTrigger>
          <UiSelectContent>
            <UiSelectItem
              v-for="(name, index) in weekdays"
              :key="`today-weekday-${index}`"
              :value="String(index)"
            >
              {{ name }}
            </UiSelectItem>
          </UiSelectContent>
        </UiSelect>
        <span class="text-sm text-muted-foreground">
          {{ t("entity.calendar.weeks.todayHint", { today: todayText }) }}
        </span>
      </div>
    </div>
  </div>
</template>
