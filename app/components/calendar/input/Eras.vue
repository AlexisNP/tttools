<script lang="ts" setup>
import { PhX } from "@phosphor-icons/vue"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import type { LeapRule } from "@@/models/LeapRule"
import {
  ERA_ACRONYM_MAX,
  ERA_MAX,
  ERA_NAME_MAX,
  eraCalendar,
  eraSpans,
  type EraIssue
} from "@@/models/Era"
import {
  eraAcronym,
  formEraIssues,
  isValidFormEra,
  newEraStart,
  removedEraMonths,
  toEras,
  type FormEra
} from "~/utils/calendar/eraForm"

/**
 * A calendar's eras: a name, an acronym, a start and an end (the last era may go on without
 * one), whether the era counts its years from 1, and whether its end also ends its year. Dates
 * use plain years; a preview gives each era's years in its own count.
 */
const eras = defineModel<FormEra[]>({ required: true })

const props = defineProps<{
  /** The calendar's months, in calendar order (the "Months of the year" tab's list) */
  months: CalendarMonth[]
  /** The form's leap rules, months by index */
  leapRules?: LeapRule[]
  /** The calendar's today: the first era starts on its year */
  today: RPGDate
}>()

const { t } = useI18n()
const errorsId = useId()

/** An era starting the day after the last one, with its name's initials as acronym */
function newEra(name: string): FormEra | undefined {
  const start = newEraStart(
    eras.value,
    props.months,
    props.leapRules ?? [],
    Number(props.today.year)
  )
  if (!start) return undefined
  return { name, acronym: eraAcronym(name), start, resetYears: false, endsYear: false }
}

const isUnnamed = (era: FormEra) => !era.name.trim()
const acronymInvalid = (era: FormEra, index: number) =>
  !era.acronym.trim() || hasIssue(index, "acronym")

/** Gives an era an end: its start's day, a year later */
function addEnd(era: FormEra) {
  era.end = { ...era.start, year: Number(era.start.year) + 1 }
}

/** Takes an era's end away, and with it the end of its year */
function removeEnd(era: FormEra) {
  delete era.end
  era.endsYear = false
}

const issues = computed(() =>
  formEraIssues(eras.value, props.months, props.leapRules).filter(
    // A removed month is told apart, by the form
    (issue) => issue.code !== "unknown_month"
  )
)

/** Whether an era's field has an issue */
function hasIssue(index: number, field: EraIssue["field"]): boolean {
  return issues.value.some((issue) => issue.era === index && issue.field === field)
}

function eraName(era: FormEra): string {
  return era.name.trim() || t("entity.calendar.eras.unnamed")
}

/** The issues as sentences, naming their era */
const issueMessages = computed(() =>
  issues.value.map((issue) =>
    t(`entity.calendar.eras.issues.${issue.code}`, { era: eraName(eras.value[issue.era]!) })
  )
)

const hasInvalidFields = computed(() => !eras.value.every(isValidFormEra))

/** Removed months holding an era's start or end */
const removedMonths = computed(() => removedEraMonths(eras.value, props.months))

/** "12 Jalen 3209" */
function dateLabel(date: RPGDate): string {
  return `${date.day} ${props.months[date.month]?.name ?? ""} ${date.year}`
}

/**
 * Each era's dates and the years it counts, in the order they start (once the eras can be
 * saved)
 */
const preview = computed(() => {
  if (!eras.value.length || issues.value.length || hasInvalidFields.value) return []
  if (removedMonths.value.length) return []

  const stored = toEras(eras.value, props.months)
  return eraSpans(stored, eraCalendar(props.months, props.leapRules ?? [])).map(
    ({ era, offset }) => {
      const values = {
        acronym: era.acronym,
        start: dateLabel(era.start),
        end: era.end ? dateLabel(era.end) : "",
        from: era.start.year - offset,
        to: era.end ? era.end.year - offset : 0,
        year: era.end?.year ?? 0
      }
      const dates = t(
        era.end ? "entity.calendar.eras.previewEra" : "entity.calendar.eras.previewOpen",
        values
      )
      return era.endsYear ? `${dates} ${t("entity.calendar.eras.previewEndsYear", values)}` : dates
    }
  )
})
</script>

<template>
  <div class="grid gap-4">
    <CalendarInputAccordionList
      v-slot="{ item: era, index, id }"
      v-model="eras"
      kind="era"
      i18n-prefix="entity.calendar.eras"
      :max="ERA_MAX"
      :name-max="ERA_NAME_MAX"
      :create="newEra"
      :name-invalid="isUnnamed"
      :errors-id="errorsId"
      :add-disabled="!months.length"
    >
      <UiLabel :for="`${id}-acronym`">
        {{ t("entity.calendar.eras.acronym") }}
      </UiLabel>
      <UiInput
        :id="`${id}-acronym`"
        v-model="era.acronym"
        type="text"
        :maxlength="ERA_ACRONYM_MAX"
        class="h-9 w-24"
        :aria-invalid="acronymInvalid(era, index) || undefined"
        :aria-describedby="acronymInvalid(era, index) ? errorsId : undefined"
        data-testid="era-acronym"
      />

      <UiLabel :for="`${id}-start`">
        {{ t("entity.calendar.eras.startsOn") }}
      </UiLabel>
      <CalendarInputEraDate
        :id="`${id}-start`"
        v-model="era.start"
        :months
        :leap-rules
        :label="t('entity.calendar.eras.startOf', { era: eraName(era) })"
        :invalid="hasIssue(index, 'start')"
        data-testid="era-start"
      />

      <UiLabel :for="`${id}-end`">
        {{ t("entity.calendar.eras.endsOn") }}
      </UiLabel>
      <div v-if="era.end" class="flex gap-2" data-testid="era-end">
        <CalendarInputEraDate
          :id="`${id}-end`"
          v-model="era.end"
          class="min-w-0 flex-1"
          :months
          :leap-rules
          :label="t('entity.calendar.eras.endOf', { era: eraName(era) })"
          :invalid="hasIssue(index, 'end')"
        />
        <UiButton
          type="button"
          variant="outline"
          size="icon"
          class="size-9 shrink-0"
          :aria-label="t('entity.calendar.eras.removeEnd')"
          data-testid="era-remove-end"
          @click="removeEnd(era)"
        >
          <PhX size="16" />
        </UiButton>
      </div>
      <div v-else class="flex flex-wrap items-center gap-2">
        <span
          class="text-sm"
          :class="hasIssue(index, 'end') ? 'text-destructive' : 'text-muted-foreground'"
        >
          {{ t("entity.calendar.eras.noEnd") }}
        </span>
        <UiButton
          :id="`${id}-end`"
          type="button"
          variant="outline"
          size="sm"
          data-testid="era-add-end"
          @click="addEnd(era)"
        >
          {{ t("entity.calendar.eras.addEnd") }}
        </UiButton>
      </div>

      <div class="sm:col-span-2 flex items-center gap-3">
        <UiSwitch :id="`${id}-reset`" v-model="era.resetYears" data-testid="era-reset-years" />
        <UiLabel :for="`${id}-reset`" class="font-normal">
          {{ t("entity.calendar.eras.resetYears") }}
        </UiLabel>
      </div>

      <div class="sm:col-span-2 flex items-center gap-3">
        <UiSwitch
          :id="`${id}-ends-year`"
          v-model="era.endsYear"
          :disabled="!era.end"
          data-testid="era-ends-year"
        />
        <UiLabel :for="`${id}-ends-year`" class="font-normal">
          {{ t("entity.calendar.eras.endsYearLabel") }}
          <span class="block text-xs text-muted-foreground">
            {{ t("entity.calendar.eras.endsYearHint") }}
          </span>
        </UiLabel>
      </div>
    </CalendarInputAccordionList>

    <!-- Every wrong name points here: the messages say which rule it breaks -->
    <div :id="errorsId" class="grid gap-2 empty:hidden">
      <FieldError v-if="hasInvalidFields" data-testid="eras-invalid-fields">
        {{ t("entity.calendar.eras.invalidFields") }}
      </FieldError>
      <FieldError
        v-for="month in removedMonths"
        :key="`removed-${month}`"
        data-testid="eras-removed-month"
      >
        {{ t("entity.calendar.eras.removedMonth", { month }) }}
      </FieldError>
      <FieldError
        v-for="(message, index) in issueMessages"
        :key="`issue-${index}`"
        data-testid="eras-issue"
      >
        {{ message }}
      </FieldError>
    </div>

    <div
      v-if="preview.length"
      class="grid gap-1 rounded-md border border-border p-3 text-sm"
      data-testid="eras-preview"
    >
      <p class="font-semibold">{{ t("entity.calendar.eras.previewTitle") }}</p>
      <ul class="grid gap-1">
        <li v-for="(line, index) in preview" :key="`preview-${index}`">{{ line }}</li>
      </ul>
    </div>
  </div>
</template>
