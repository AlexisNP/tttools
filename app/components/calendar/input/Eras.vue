<script lang="ts" setup>
import { PhPlus, PhTrash, PhX } from "@phosphor-icons/vue"
import { cn } from "@/lib/utils"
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
} from "~/utils/eraForm"

/**
 * A calendar's eras: a name, an acronym, a start and an end (the last era may go on without
 * one), whether the era counts its years from 1, and whether its end also ends its year. Dates
 * use plain years; a preview gives each era's years in its own count. Each era is an accordion
 * item: its name in the header, its options inside.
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
const id = useId()

/**
 * A stable key per era (its index changes when one before it goes), for the list and the
 * accordion's open items
 */
const keys = new WeakMap<FormEra, string>()
let lastKey = 0
function keyOf(era: FormEra): string {
  const raw = toRaw(era)
  if (!keys.has(raw)) keys.set(raw, `${id}-era-${lastKey++}`)
  return keys.get(raw)!
}

/** Keys of the open items */
const openItems = ref<string[]>([])

const isFull = computed(() => eras.value.length >= ERA_MAX)

/** The new era's name, typed above the list */
const newName = ref("")
const newNameInput = useTemplateRef<{ $el: HTMLInputElement }>("newNameInput")
const canAdd = computed(() => !isFull.value && !!newName.value.trim() && props.months.length > 0)

/**
 * Adds an era starting the day after the last one, with its name's initials as acronym, open
 * to pick its dates
 */
function addEra() {
  const start = newEraStart(
    eras.value,
    props.months,
    props.leapRules ?? [],
    Number(props.today.year)
  )
  if (!start || !canAdd.value) return

  const name = newName.value.trim()
  const era: FormEra = {
    name,
    acronym: eraAcronym(name),
    start,
    resetYears: false,
    endsYear: false
  }
  eras.value.push(era)
  openItems.value.push(keyOf(era))
  newName.value = ""
  newNameInput.value?.$el.focus()
}

function removeEra(index: number) {
  eras.value.splice(index, 1)
}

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
    <p class="text-sm text-muted-foreground">
      {{ t("entity.calendar.eras.description") }}
    </p>

    <div class="grid gap-2">
      <UiLabel :for="`${id}-new-era-name`" class="font-bold">
        {{ t("entity.calendar.eras.newLabel") }}
      </UiLabel>
      <div class="flex gap-2">
        <UiInput
          :id="`${id}-new-era-name`"
          ref="newNameInput"
          v-model="newName"
          type="text"
          :maxlength="ERA_NAME_MAX"
          :placeholder="t('entity.calendar.eras.namePlaceholder')"
          data-testid="new-era-name"
          @keydown.enter.prevent="addEra"
        />
        <UiButton
          type="button"
          size="icon"
          class="shrink-0"
          :disabled="!canAdd"
          :aria-label="t('entity.calendar.eras.add')"
          data-testid="add-era"
          @click="addEra"
        >
          <PhPlus size="18" weight="bold" />
        </UiButton>
      </div>
      <p v-if="isFull" class="text-sm text-muted-foreground">
        {{ t("entity.calendar.eras.full", { max: ERA_MAX }) }}
      </p>
    </div>

    <UiAccordion
      v-if="eras.length"
      v-model="openItems"
      type="multiple"
      class="rounded-md border border-border divide-y divide-border"
      data-testid="eras"
    >
      <UiAccordionItem
        v-for="(era, index) in eras"
        :key="keyOf(era)"
        :value="keyOf(era)"
        class="p-2"
        data-testid="era"
      >
        <UiAccordionHeader>
          <UiAccordionTrigger data-testid="era-toggle">
            <span class="sr-only">
              {{ t("entity.calendar.eras.toggle", { name: eraName(era) }) }}
            </span>
          </UiAccordionTrigger>
          <UiInput
            v-model="era.name"
            type="text"
            :maxlength="ERA_NAME_MAX"
            class="h-9"
            :class="cn({ 'border-destructive': !era.name.trim() })"
            :placeholder="t('entity.calendar.eras.namePlaceholder')"
            :aria-label="t('entity.calendar.eras.name')"
            data-testid="era-name"
          />
          <UiButton
            type="button"
            variant="destructive"
            size="icon"
            class="size-9 shrink-0"
            :aria-label="t('entity.calendar.eras.deleteOne', { name: eraName(era) })"
            @click="removeEra(index)"
          >
            <PhTrash size="18" />
          </UiButton>
        </UiAccordionHeader>

        <!-- Labels above their fields on phones, beside them from sm -->
        <UiAccordionContent
          class="grid sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center gap-x-4 gap-y-2 pt-3 pb-1 px-1 sm:pl-10 sm:pr-11"
        >
          <UiLabel :for="`${keyOf(era)}-acronym`">
            {{ t("entity.calendar.eras.acronym") }}
          </UiLabel>
          <UiInput
            :id="`${keyOf(era)}-acronym`"
            v-model="era.acronym"
            type="text"
            :maxlength="ERA_ACRONYM_MAX"
            class="h-9 w-24"
            :class="cn({ 'border-destructive': !era.acronym.trim() || hasIssue(index, 'acronym') })"
            data-testid="era-acronym"
          />

          <UiLabel :for="`${keyOf(era)}-start`">
            {{ t("entity.calendar.eras.startsOn") }}
          </UiLabel>
          <CalendarInputEraDate
            :id="`${keyOf(era)}-start`"
            v-model="era.start"
            :months
            :leap-rules
            :label="t('entity.calendar.eras.startOf', { era: eraName(era) })"
            :invalid="hasIssue(index, 'start')"
            data-testid="era-start"
          />

          <UiLabel :for="`${keyOf(era)}-end`">
            {{ t("entity.calendar.eras.endsOn") }}
          </UiLabel>
          <div v-if="era.end" class="flex gap-2" data-testid="era-end">
            <CalendarInputEraDate
              :id="`${keyOf(era)}-end`"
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
              :id="`${keyOf(era)}-end`"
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
            <UiSwitch
              :id="`${keyOf(era)}-reset`"
              v-model="era.resetYears"
              data-testid="era-reset-years"
            />
            <UiLabel :for="`${keyOf(era)}-reset`" class="font-normal">
              {{ t("entity.calendar.eras.resetYears") }}
            </UiLabel>
          </div>

          <div class="sm:col-span-2 flex items-center gap-3">
            <UiSwitch
              :id="`${keyOf(era)}-ends-year`"
              v-model="era.endsYear"
              :disabled="!era.end"
              data-testid="era-ends-year"
            />
            <UiLabel :for="`${keyOf(era)}-ends-year`" class="font-normal">
              {{ t("entity.calendar.eras.endsYearLabel") }}
              <span class="block text-xs text-muted-foreground">
                {{ t("entity.calendar.eras.endsYearHint") }}
              </span>
            </UiLabel>
          </div>
        </UiAccordionContent>
      </UiAccordionItem>
    </UiAccordion>

    <p v-else class="text-center italic opacity-50">
      {{ t("entity.calendar.eras.empty") }}
    </p>

    <p v-if="hasInvalidFields" class="text-sm text-destructive" data-testid="eras-invalid-fields">
      {{ t("entity.calendar.eras.invalidFields") }}
    </p>
    <p
      v-for="month in removedMonths"
      :key="`removed-${month}`"
      class="text-sm text-destructive"
      data-testid="eras-removed-month"
    >
      {{ t("entity.calendar.eras.removedMonth", { month }) }}
    </p>
    <p
      v-for="(message, index) in issueMessages"
      :key="`issue-${index}`"
      class="text-sm text-destructive"
      data-testid="eras-issue"
    >
      {{ message }}
    </p>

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
