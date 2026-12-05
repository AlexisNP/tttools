<script lang="ts" setup>
import { PhEyeClosed, PhPlus, PhTrash } from "@phosphor-icons/vue"
import { cn } from "@/lib/utils"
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
} from "~/utils/moonForm"

/**
 * A calendar's moons: a name, a cycle (and how far into it the calendar starts), how the phase
 * shown is rounded, two colours, and whether the moon is hidden from viewers. Each moon is an
 * accordion item: its name in the header, its options and a preview of its phases inside.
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
const id = useId()

/**
 * A stable key per moon (its index changes when one before it goes), for the list and the
 * accordion's open items
 */
const keys = new WeakMap<FormMoon, string>()
let lastKey = 0
function keyOf(moon: FormMoon): string {
  const raw = toRaw(moon)
  if (!keys.has(raw)) keys.set(raw, `${id}-moon-${lastKey++}`)
  return keys.get(raw)!
}

/** Keys of the open items */
const openItems = ref<string[]>([])

const isFull = computed(() => moons.value.length >= MOON_MAX)

/** The new moon's name, typed above the list */
const newName = ref("")
const newNameInput = useTemplateRef<{ $el: HTMLInputElement }>("newNameInput")
const canAdd = computed(() => !isFull.value && !!newName.value.trim())

/** Adds a public moon, in colours no other moon has yet, open to set its options */
function addMoon() {
  if (!canAdd.value) return

  const moon = newFormMoon(newName.value, moons.value)
  moons.value.push(moon)
  openItems.value.push(keyOf(moon))
  newName.value = ""
  newNameInput.value?.$el.focus()
}

function removeMoon(index: number) {
  moons.value.splice(index, 1)
}

const issues = computed(() => formMoonIssues(moons.value))

/** Whether a moon's name is missing, too long or used by another one */
function hasNameIssue(index: number): boolean {
  const moon = moons.value[index]!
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
    <p class="text-sm text-muted-foreground">
      {{ t("entity.calendar.moons.description") }}
    </p>

    <div class="grid gap-2">
      <UiLabel :for="`${id}-new-moon-name`" class="font-bold">
        {{ t("entity.calendar.moons.newLabel") }}
      </UiLabel>
      <div class="flex gap-2">
        <UiInput
          :id="`${id}-new-moon-name`"
          ref="newNameInput"
          v-model="newName"
          type="text"
          :maxlength="MOON_NAME_MAX"
          :placeholder="t('entity.calendar.moons.namePlaceholder')"
          data-testid="new-moon-name"
          @keydown.enter.prevent="addMoon"
        />
        <UiButton
          type="button"
          size="icon"
          class="shrink-0"
          :disabled="!canAdd"
          :aria-label="t('entity.calendar.moons.add')"
          data-testid="add-moon"
          @click="addMoon"
        >
          <PhPlus size="18" weight="bold" />
        </UiButton>
      </div>
      <p v-if="isFull" class="text-sm text-muted-foreground" data-testid="moons-full">
        {{ t("entity.calendar.moons.full", { max: MOON_MAX }) }}
      </p>
    </div>

    <UiAccordion
      v-if="moons.length"
      v-model="openItems"
      type="multiple"
      class="rounded-md border border-border divide-y divide-border"
      data-testid="moons-input"
    >
      <UiAccordionItem
        v-for="(moon, index) in moons"
        :key="keyOf(moon)"
        :value="keyOf(moon)"
        class="p-2"
        data-testid="moon-item"
      >
        <UiAccordionHeader>
          <UiAccordionTrigger data-testid="moon-toggle">
            <span class="sr-only">
              {{ t("entity.calendar.moons.toggle", { moon: moonName(moon) }) }}
            </span>
          </UiAccordionTrigger>
          <div class="relative min-w-0 flex-1">
            <UiInput
              v-model="moon.name"
              type="text"
              :maxlength="MOON_NAME_MAX"
              class="h-9"
              :class="cn({ 'border-destructive': hasNameIssue(index), 'pr-9': moon.hidden })"
              :placeholder="t('entity.calendar.moons.namePlaceholder')"
              :aria-label="t('entity.calendar.moons.name')"
              data-testid="moon-name"
            />
            <PhEyeClosed
              v-if="moon.hidden"
              size="18"
              class="absolute right-3 top-1/2 -translate-y-1/2 opacity-60"
              :aria-label="t('entity.calendar.moons.isHidden')"
              role="img"
              data-testid="moon-hidden-mark"
            />
          </div>
          <UiButton
            type="button"
            variant="destructive"
            size="icon"
            class="size-9 shrink-0"
            :aria-label="t('entity.calendar.moons.deleteOne', { moon: moonName(moon) })"
            data-testid="moon-delete"
            @click="removeMoon(index)"
          >
            <PhTrash size="18" />
          </UiButton>
        </UiAccordionHeader>

        <!-- Labels above their fields on phones, beside them from sm -->
        <UiAccordionContent
          class="grid sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center gap-x-4 gap-y-2 pt-3 pb-1 px-1 sm:pl-10 sm:pr-11"
        >
          <UiLabel :for="`${keyOf(moon)}-cycle`">
            {{ t("entity.calendar.moons.cycle") }}
          </UiLabel>
          <div class="flex items-center gap-2">
            <UiInput
              :id="`${keyOf(moon)}-cycle`"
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

          <UiLabel :for="`${keyOf(moon)}-shift`">
            {{ t("entity.calendar.moons.shift") }}
          </UiLabel>
          <div class="flex items-center gap-2">
            <UiInput
              :id="`${keyOf(moon)}-shift`"
              v-model="moon.shift"
              type="number"
              step="1"
              :min="-MOON_SHIFT_MAX"
              :max="MOON_SHIFT_MAX"
              class="h-9 w-28"
              :aria-describedby="`${keyOf(moon)}-shift-hint`"
              data-testid="moon-shift"
            />
            <span class="text-sm">{{ t("entity.calendar.moons.daysUnit") }}</span>
          </div>
          <p :id="`${keyOf(moon)}-shift-hint`" class="sm:col-start-2 text-xs text-muted-foreground">
            {{ t("entity.calendar.moons.shiftHint") }}
          </p>

          <UiLabel :for="`${keyOf(moon)}-rounding`">
            {{ t("entity.calendar.moons.rounding") }}
          </UiLabel>
          <UiSelect v-model="moon.rounding">
            <UiSelectTrigger
              :id="`${keyOf(moon)}-rounding`"
              class="h-auto min-h-9 py-1.5 text-left"
              :aria-describedby="`${keyOf(moon)}-rounding-hint`"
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
          <p
            :id="`${keyOf(moon)}-rounding-hint`"
            class="sm:col-start-2 text-xs text-muted-foreground"
          >
            {{ t("entity.calendar.moons.roundingHint") }}
          </p>

          <UiLabel :for="`${keyOf(moon)}-color`">
            {{ t("entity.calendar.moons.color") }}
          </UiLabel>
          <div class="sm:max-w-56" data-testid="moon-color">
            <InputHexColor
              :id="`${keyOf(moon)}-color`"
              v-model="moon.color"
              :label="t('entity.calendar.moons.colorOf', { moon: moonName(moon) })"
            />
          </div>

          <UiLabel :for="`${keyOf(moon)}-shadow-color`">
            {{ t("entity.calendar.moons.shadowColor") }}
          </UiLabel>
          <div class="sm:max-w-56" data-testid="moon-shadow-color">
            <InputHexColor
              :id="`${keyOf(moon)}-shadow-color`"
              v-model="moon.shadowColor"
              :label="t('entity.calendar.moons.shadowColorOf', { moon: moonName(moon) })"
            />
          </div>

          <div class="sm:col-span-2 flex items-center gap-3 pt-1">
            <UiSwitch
              :id="`${keyOf(moon)}-hidden`"
              v-model="moon.hidden"
              data-testid="moon-hidden"
            />
            <UiLabel :for="`${keyOf(moon)}-hidden`" class="font-normal">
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
                <span class="sr-only">
                  {{ t(`entity.calendar.moons.phases.${phase.name}`) }}:
                </span>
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
        </UiAccordionContent>
      </UiAccordionItem>
    </UiAccordion>

    <p v-else class="text-center italic opacity-50" data-testid="moons-empty">
      {{ t("entity.calendar.moons.empty") }}
    </p>

    <p v-if="hasInvalidFields" class="text-sm text-destructive" data-testid="moons-invalid-fields">
      {{
        t("entity.calendar.moons.invalidFields", {
          max: MOON_NAME_MAX,
          cycleMax: MOON_CYCLE_MAX
        })
      }}
    </p>
    <p
      v-for="(message, index) in issueMessages"
      :key="`issue-${index}`"
      class="text-sm text-destructive"
      data-testid="moons-issue"
    >
      {{ message }}
    </p>
  </div>
</template>
