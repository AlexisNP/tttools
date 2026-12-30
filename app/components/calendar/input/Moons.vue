<script lang="ts" setup>
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import type { Era } from "@@/models/Era"
import type { LeapRule } from "@@/models/LeapRule"
import {
  MOON_CYCLE_MAX,
  MOON_CYCLE_MIN,
  MOON_MAX,
  MOON_NAME_MAX,
  MOON_SHIFT_MAX,
  moonRoundings
} from "@@/models/Moon"
import { calendarFrame, isCalendarDate } from "#shared/utils/calendar"
import {
  formMoonIssues,
  isValidFormMoon,
  moonPreview,
  newFormMoon,
  type FormMoon
} from "~/utils/calendar/moonForm"

/**
 * A calendar's moons: a name, a cycle (and how far into it the calendar starts), how the phase
 * shown is rounded, two colours, and whether the moon is hidden from viewers. A preview of its
 * phases comes with its options.
 */
const props = defineProps<{
  /** The calendar's months, in calendar order (the "Months of the year" tab's list) */
  months: CalendarMonth[]
  /** The form's leap rules, months by index */
  leapRules?: LeapRule[]
  /** The form's eras: the days they remove do not move the moons */
  eras?: Era[]
  /** The calendar's today: the preview starts on it */
  today: RPGDate
}>()

const moons = defineModel<FormMoon[]>({ required: true })

const { t } = useI18n()
const errorsId = useId()

/** A public moon, in colours no other moon has yet */
const newMoon = (name: string) => newFormMoon(name, moons.value)

const issues = computed(() => formMoonIssues(moons.value))

/** Whether a moon's name is missing, too long or used by another one */
function hasNameIssue(moon: FormMoon, index: number): boolean {
  return (
    !moon.name.trim() ||
    moon.name.trim().length > MOON_NAME_MAX ||
    issues.value.some((issue) => issue.moon === index)
  )
}

function moonName(moon: FormMoon): string {
  return moon.name.trim() || t("entity.calendar.moons.unnamed")
}

/** The issues as sentences, naming their moon */
const issueMessages = computed(() =>
  issues.value.map((issue) =>
    t(`entity.calendar.moons.issues.${issue.code}`, {
      moon: moonName(moons.value[issue.moon]!)
    })
  )
)

const hasInvalidFields = computed(() => !moons.value.every(isValidFormMoon))

/** The calendar as the form has it, for the previews; none while today is not one of its days */
const frame = computed(() => {
  // Positions follow the list: moved months keep their old one until saved
  const months = props.months.map((month, position) => ({ ...month, position }))
  const frame = calendarFrame(months, props.leapRules ?? [], props.eras ?? [])
  return isCalendarDate(props.today, frame) ? frame : undefined
})

/**
 * Each moon's phases from today on (by index), for those whose fields are valid. Computed once
 * per change: a long cycle takes a loop over its days.
 */
const previews = computed(() =>
  moons.value.map((moon) =>
    frame.value && isValidFormMoon(moon) ? moonPreview(moon, props.today, frame.value) : undefined
  )
)

/** "14 Secundo 5" (plain years, like the rest of the calendar forms) */
function formatDate(date: RPGDate): string {
  return `${date.day} ${frame.value?.months[Number(date.month)]?.name ?? ""} ${date.year}`
}
</script>

<template>
  <div class="grid gap-4">
    <CalendarInputAccordionList
      v-model="moons"
      kind="moon"
      i18n-prefix="entity.calendar.moons"
      :max="MOON_MAX"
      :name-max="MOON_NAME_MAX"
      :create="newMoon"
      :name-invalid="hasNameIssue"
      :errors-id="errorsId"
    >
      <template #mark="{ item: moon }">
        <span
          class="size-3 shrink-0 rounded-full border"
          :style="{ backgroundColor: moon.color, borderColor: moon.shadowColor }"
          aria-hidden="true"
          data-testid="moon-mark"
        />
      </template>
      <template #default="{ item: moon, index, id }">
        <UiLabel :for="`${id}-cycle`">
          {{ t("entity.calendar.moons.cycle") }}
        </UiLabel>
        <div class="flex items-center gap-2">
          <UiInput
            :id="`${id}-cycle`"
            v-model="moon.cycle"
            type="number"
            step="0.01"
            :min="MOON_CYCLE_MIN"
            :max="MOON_CYCLE_MAX"
            class="h-9 w-28"
            data-testid="moon-cycle"
          />
          <span class="text-sm">{{ t("entity.calendar.moons.daysUnit") }}</span>
        </div>

        <UiLabel :for="`${id}-shift`">
          {{ t("entity.calendar.moons.shift") }}
        </UiLabel>
        <div class="flex items-center gap-2">
          <UiInput
            :id="`${id}-shift`"
            v-model="moon.shift"
            type="number"
            step="1"
            :min="-MOON_SHIFT_MAX"
            :max="MOON_SHIFT_MAX"
            class="h-9 w-28"
            :aria-describedby="`${id}-shift-hint`"
            data-testid="moon-shift"
          />
          <span class="text-sm">{{ t("entity.calendar.moons.daysUnit") }}</span>
        </div>
        <p :id="`${id}-shift-hint`" class="sm:col-start-2 text-xs text-muted-foreground">
          {{ t("entity.calendar.moons.shiftHint") }}
        </p>

        <UiLabel :for="`${id}-rounding`">
          {{ t("entity.calendar.moons.rounding") }}
        </UiLabel>
        <UiSelect v-model="moon.rounding">
          <UiSelectTrigger
            :id="`${id}-rounding`"
            class="h-auto min-h-9 py-1.5 text-left"
            :aria-describedby="`${id}-rounding-hint`"
            data-testid="moon-rounding"
          >
            <UiSelectValue />
          </UiSelectTrigger>
          <UiSelectContent>
            <UiSelectItem v-for="rounding in moonRoundings" :key="rounding" :value="rounding">
              {{ t(`entity.calendar.moons.roundings.${rounding}`) }}
            </UiSelectItem>
          </UiSelectContent>
        </UiSelect>
        <p :id="`${id}-rounding-hint`" class="sm:col-start-2 text-xs text-muted-foreground">
          {{ t("entity.calendar.moons.roundingHint") }}
        </p>

        <UiLabel :for="`${id}-color`">
          {{ t("entity.calendar.moons.color") }}
        </UiLabel>
        <div class="sm:max-w-56" data-testid="moon-color">
          <InputHexColor
            :id="`${id}-color`"
            v-model="moon.color"
            :label="t('entity.calendar.moons.colorOf', { moon: moonName(moon) })"
          />
        </div>

        <UiLabel :for="`${id}-shadow-color`">
          {{ t("entity.calendar.moons.shadowColor") }}
        </UiLabel>
        <div class="sm:max-w-56" data-testid="moon-shadow-color">
          <InputHexColor
            :id="`${id}-shadow-color`"
            v-model="moon.shadowColor"
            :label="t('entity.calendar.moons.shadowColorOf', { moon: moonName(moon) })"
          />
        </div>

        <div class="sm:col-span-2 flex items-center gap-3 pt-1">
          <UiSwitch :id="`${id}-hidden`" v-model="moon.hidden" data-testid="moon-hidden" />
          <UiLabel :for="`${id}-hidden`" class="font-normal">
            {{ t("entity.calendar.moons.hiddenLabel") }}
            <span class="block text-xs text-muted-foreground">
              {{ t("entity.calendar.moons.hiddenHint") }}
            </span>
          </UiLabel>
        </div>

        <!-- The phases from today on, as the month view will draw them -->
        <div
          v-if="previews[index]"
          class="sm:col-span-2 grid gap-2 rounded-md bg-muted/40 p-2"
          data-testid="moon-preview"
        >
          <p class="text-xs font-bold">{{ t("entity.calendar.moons.previewTitle") }}</p>
          <ul class="flex flex-wrap gap-x-3 gap-y-2">
            <li
              v-for="{ date, phase } in previews[index]!.phases"
              :key="phase.index"
              :title="t(`entity.calendar.moons.phases.${phase.name}`)"
              class="flex w-14 flex-col items-center gap-1 text-center text-2xs leading-tight"
              data-testid="moon-preview-phase"
            >
              <CalendarMoon
                class="size-5"
                :phase="phase.index"
                :color="moon.color"
                :shadow-color="moon.shadowColor"
                :hidden="moon.hidden"
              />
              <span class="sr-only"> {{ t(`entity.calendar.moons.phases.${phase.name}`) }}: </span>
              <span>{{ formatDate(date) }}</span>
            </li>
          </ul>
          <p class="text-xs" data-testid="moon-next-full">
            {{
              previews[index]!.nextFull
                ? t("entity.calendar.moons.nextFull", {
                    date: formatDate(previews[index]!.nextFull!)
                  })
                : t("entity.calendar.moons.noFull")
            }}
          </p>
        </div>
      </template>
    </CalendarInputAccordionList>

    <!-- Every wrong name points here: the messages say which rule it breaks -->
    <div :id="errorsId" class="grid gap-2 empty:hidden">
      <FieldError v-if="hasInvalidFields" data-testid="moons-invalid-fields">
        {{
          t("entity.calendar.moons.invalidFields", {
            max: MOON_NAME_MAX,
            cycleMax: MOON_CYCLE_MAX
          })
        }}
      </FieldError>
      <FieldError
        v-for="(message, index) in issueMessages"
        :key="`issue-${index}`"
        data-testid="moons-issue"
      >
        {{ message }}
      </FieldError>
    </div>
  </div>
</template>
