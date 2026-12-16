<script lang="ts" setup>
import { areValidWeekdays, type Calendar } from "@@/models/CalendarConfig"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import type { RPGDate } from "@@/models/Date"
import { isRemovedDay } from "@@/models/Era"
import { sortCategories } from "@@/models/Category"
import {
  PhCalendarDots,
  PhCalendarPlus,
  PhCircleNotch,
  PhHourglassMedium,
  PhLeaf,
  PhListNumbers,
  PhMoon,
  PhTag,
  PhWarning,
  PhWrench
} from "@phosphor-icons/vue"
import type { World } from "@@/models/World"
import {
  calendarFrame,
  eventDateIssues,
  fitDateToYear,
  isOrphanedEvent,
  sortMonths
} from "#shared/utils/calendar"
import {
  areValidFormLeapRules,
  areValidFormMonths,
  toFormLeapRules,
  toLeapRules,
  type FormLeapRule
} from "~/utils/leapRuleForm"
import { areValidFormSeasons, toFormSeasons, toSeasons, type FormSeason } from "~/utils/seasonForm"
import {
  areValidFormEras,
  removedEraMonths,
  toEras,
  toFormEras,
  type FormEra
} from "~/utils/eraForm"
import {
  areValidFormCategories,
  deletedCategories,
  toCategories,
  toFormCategories,
  type FormCategory
} from "~/utils/categoryForm"
import { areValidFormMoons, toFormMoons, toMoons, type FormMoon } from "~/utils/moonForm"

const props = defineProps<{
  calendar: Calendar | null
  world: World | null
}>()

const { t } = useI18n()

/**
 * Weeks are only edited (and sent) when the calendar was loaded with them; leap rules,
 * seasons, eras, categories and moons too
 */
const hasWeeksData = props.calendar?.weekdays !== undefined
const hasLeapData = props.calendar?.leapRules !== undefined
const hasSeasonsData = props.calendar?.seasons !== undefined
const hasErasData = props.calendar?.eras !== undefined
const hasCategoriesData = props.calendar?.categories !== undefined
const hasMoonsData = props.calendar?.moons !== undefined

/** The months as stored, in calendar order: what event dates point to */
const storedMonths = sortMonths(props.calendar?.months ?? [])

// The months and weekdays are edited in place: copy them, so the page's calendar only changes
// once saved. Months keep their id: the API keeps (and moves) the months that have one
const calendarSkeleton = ref<Calendar>({
  ...props.calendar,
  months: storedMonths.map((month) => ({ ...month })),
  weekdays: [...(props.calendar?.weekdays ?? [])],
  weekStart: props.calendar?.weekStart ?? 0
} as Calendar)

/** Leap rules point to month objects while edited (see FormLeapRule) */
const leapRules = ref<FormLeapRule[]>(
  toFormLeapRules(props.calendar?.leapRules ?? [], calendarSkeleton.value.months)
)
/** The leap rules as stored: months by their index in the list, which is the calendar order */
const storedLeapRules = computed(() => toLeapRules(leapRules.value, calendarSkeleton.value.months))

/** Seasons point to their first month object while edited (see FormSeason) */
const seasons = ref<FormSeason[]>(
  toFormSeasons(props.calendar?.seasons ?? [], calendarSkeleton.value.months)
)
useSeasonsFollowMonths(seasons, () => calendarSkeleton.value.months)

/** Eras point to their dates' month objects while edited (see FormEra) */
const eras = ref<FormEra[]>(toFormEras(props.calendar?.eras ?? [], calendarSkeleton.value.months))
/** The eras as stored: months by index, in the order they start */
const storedEras = computed(() => toEras(eras.value, calendarSkeleton.value.months))
/** Whether the eras can be saved, against the edited months and leap rules */
const validEras = computed(() =>
  areValidFormEras(eras.value, calendarSkeleton.value.months, storedLeapRules.value)
)

/** Categories keep their id: the API keeps (and updates) those that have one */
const categories = ref<FormCategory[]>(toFormCategories(props.calendar?.categories ?? []))

/** Moons, in the order they are shown: the API replaces them all with the ones sent */
const moons = ref<FormMoon[]>(toFormMoons(props.calendar?.moons ?? []))

/** Months in calendar order, which is what dates use */
const sortedMonths = computed(() => calendarSkeleton.value.months)

/** Extra days can only be outside the week when the calendar has weeks */
const hasWeeks = computed(() => (calendarSkeleton.value.weekdays?.length ?? 0) > 0)

type FormTabs =
  "global" | "months" | "seasons" | "eras" | "leapDays" | "weeks" | "moons" | "categories"
const activeTab = ref<FormTabs>("global")
const tabCount =
  2 +
  Number(hasSeasonsData) +
  Number(hasErasData) +
  Number(hasLeapData) +
  Number(hasWeeksData) +
  Number(hasCategoriesData) +
  Number(hasMoonsData)
/** Up to 5 tabs fit in a row from md, 6 to 8 in two rows; 2 per row on phones */
const tabColumns =
  {
    3: "grid-cols-3",
    4: "grid-cols-2 md:grid-cols-4",
    5: "grid-cols-2 md:grid-cols-5",
    6: "grid-cols-2 md:grid-cols-3",
    7: "grid-cols-2 md:grid-cols-4",
    8: "grid-cols-2 md:grid-cols-4"
  }[tabCount] ?? "grid-cols-2"

const newCalendarName = shallowRef<HTMLInputElement>()
useFocus(newCalendarName, { initialValue: true })

/**
 * === Events and the new months ===
 *
 * Changing the months, the leap rules or the eras can leave events on days that no longer
 * exist, or in a removed month: they are kept as orphaned events, but listed so the GM knows to
 * move them. Events whose dates all still exist can also stop fitting together (months swapped
 * under an event that spans them): they stay on the calendar, and are listed to be fixed. Both
 * end up on the calendar's orphaned events page; neither stops the calendar from being saved.
 */
const events = shallowRef<CalendarEvent[]>([])
onMounted(async () => {
  if (!props.calendar?.id) return
  const { data } = await tryCatch(
    $fetch<{ data: Calendar | null }>("/api/calendars/query", {
      query: { id: props.calendar.id, full: true }
    })
  )
  events.value = data?.data?.events ?? []
})

/** A stored date, moved along with its month: null when its month is removed */
function movedDate(date: RPGDate, months: CalendarMonth[]): RPGDate | null {
  const id = storedMonths[Number(date.month)]?.id
  const month = months.findIndex((m) => m.id !== undefined && m.id === id)
  return month < 0 ? null : { ...date, month }
}

/** Events in removed months, by month name */
const removedMonthsWithEvents = computed(() => {
  const removed = new Set<string>()
  for (const event of events.value) {
    for (const date of [event.startDate, event.endDate, event.repeat?.until]) {
      if (!date) continue
      const stored = storedMonths[Number(date.month)]
      if (stored && !movedDate(date, calendarSkeleton.value.months)) removed.add(stored.name)
    }
  }
  return [...removed]
})

/**
 * Events whose dates fit the stored calendar but would not fit the edited one, with whether
 * they would be orphaned (a date missing) or only broken (dates that no longer fit together)
 */
const unfittedEvents = computed<{ event: CalendarEvent; orphaned: boolean }[]>(() => {
  if (!events.value.length || !areValidFormMonths(calendarSkeleton.value.months)) return []
  if (!areValidFormLeapRules(leapRules.value, calendarSkeleton.value.months)) return []
  if (!validEras.value) return []

  const before = calendarFrame(
    storedMonths,
    props.calendar?.leapRules ?? [],
    props.calendar?.eras ?? []
  )
  const after = calendarFrame(
    calendarSkeleton.value.months.map((month, position) => ({ ...month, position })),
    storedLeapRules.value,
    storedEras.value
  )
  return events.value.flatMap((event) => {
    const start = movedDate(event.startDate, calendarSkeleton.value.months)
    // No end date (null from the API, or missing): nothing to move
    const end = event.endDate ? movedDate(event.endDate, calendarSkeleton.value.months) : undefined
    const until = event.repeat?.until
      ? movedDate(event.repeat.until, calendarSkeleton.value.months)
      : undefined
    // In a removed month: listed apart
    if (!start || end === null || until === null) return []

    const fitted = !eventDateIssues(event.startDate, event.endDate, before, event.repeat).length
    const repeat = event.repeat && { ...event.repeat, until: until ?? event.repeat.until }
    if (!fitted || !eventDateIssues(start, end, after, repeat).length) return []
    return [{ event, orphaned: isOrphanedEvent({ startDate: start, endDate: end, repeat }, after) }]
  })
})

/** Events that would land on days that no longer exist: kept as orphaned events */
const strandedEvents = computed(() =>
  unfittedEvents.value.filter(({ orphaned }) => orphaned).map(({ event }) => event)
)

/** Events whose dates would all exist, but no longer fit together: left on the calendar */
const brokenStrandedEvents = computed(() =>
  unfittedEvents.value.filter(({ orphaned }) => !orphaned).map(({ event }) => event)
)

/** Whether a warning above lists events that will end up on the orphaned events page */
const hasOrphansHint = computed(
  () =>
    removedMonthsWithEvents.value.length > 0 ||
    strandedEvents.value.length > 0 ||
    brokenStrandedEvents.value.length > 0
)

/**
 * Today in the new month order, moved to a day that exists: null when its month is removed
 * (the API needs today in the new order, like the leap rules)
 */
const movedToday = computed<RPGDate | null>(() => {
  const today = props.calendar?.today
  const moved = today && movedDate(today, calendarSkeleton.value.months)
  if (!moved || !areValidFormMonths(calendarSkeleton.value.months)) return moved ?? null
  const after = calendarFrame(
    calendarSkeleton.value.months.map((month, position) => ({ ...month, position })),
    storedLeapRules.value
  )
  return fitDateToYear(moved, after)
})

/** The name of today's month, when it is removed */
const removedTodayMonth = computed(() =>
  props.calendar?.today && !movedToday.value
    ? (storedMonths[Number(props.calendar.today.month)]?.name ?? null)
    : null
)

/** Today on a day the edited eras remove, by ending their year early: it cannot be saved */
const isTodayRemoved = computed(
  () => !!movedToday.value && isRemovedDay(movedToday.value, storedEras.value)
)

/** Removed months that hold an era's start or end */
const removedMonthsWithEras = computed(() =>
  removedEraMonths(eras.value, calendarSkeleton.value.months)
)

/** Stored categories the form no longer has that events have: saving takes them off */
const categoriesWithEvents = computed(() => {
  if (!hasCategoriesData) return []
  const removed = deletedCategories(props.calendar?.categories ?? [], categories.value)
  return sortCategories(removed)
    .map((category) => ({
      category,
      count: events.value.filter((event) => event.category?.id === category.id).length
    }))
    .filter(({ count }) => count > 0)
})

/** Events listed in the warning, the others counted */
const STRANDED_LISTED = 5

/**
 * === Form Validation ===
 */

/**
 * Whether the skeleton has valid month data: a regular month at least, each month of a length
 * that suits its kind, leap rules, seasons and eras that fit them, no removed month with eras,
 * and today on a day that exists. Removing a month with events is allowed: they are orphaned.
 */
const validSkeletonMonths = computed(
  () =>
    areValidFormMonths(calendarSkeleton.value.months) &&
    areValidFormLeapRules(leapRules.value, calendarSkeleton.value.months) &&
    areValidFormSeasons(seasons.value, calendarSkeleton.value.months, storedLeapRules.value) &&
    validEras.value &&
    !removedTodayMonth.value &&
    !isTodayRemoved.value
)

/** Whether the skeleton has a valid name */
const validSkeletonGeneral = computed(() => calendarSkeleton.value.name)

/** Whether the weeks are valid: none, or enough distinct named days */
const validSkeletonWeeks = computed(() => areValidWeekdays(calendarSkeleton.value.weekdays ?? []))

/** Whether the categories are valid: distinct names, 50 at most */
const validSkeletonCategories = computed(
  () => !hasCategoriesData || areValidFormCategories(categories.value)
)

/** Whether the moons are valid: their own fields, distinct names, 8 at most */
const validSkeletonMoons = computed(() => !hasMoonsData || areValidFormMoons(moons.value))

/** Whether all the data checks above are a-ok */
const validSkeleton = computed(
  () =>
    validSkeletonGeneral.value &&
    validSkeletonMonths.value &&
    validSkeletonWeeks.value &&
    validSkeletonCategories.value &&
    validSkeletonMoons.value
)

/** Send the data to the store for validation */
const isUpdatingCalendar = ref<boolean>(false)
const hasSaveError = ref<boolean>(false)

async function handleSubmit() {
  isUpdatingCalendar.value = true
  hasSaveError.value = false

  // Without weeks (or leap rules, seasons, eras, categories, moons) in the body, the API keeps
  // the calendar's.
  // Today, the leap rules, the seasons and the eras use the new month order
  const { weekdays, weekStart, ...rest } = calendarSkeleton.value
  const fetchBody = {
    ...rest,
    today: movedToday.value ?? rest.today,
    // Undefined is left out of the body
    leapRules: hasLeapData ? storedLeapRules.value : undefined,
    seasons: hasSeasonsData ? toSeasons(seasons.value, calendarSkeleton.value.months) : undefined,
    eras: hasErasData ? storedEras.value : undefined,
    categories: hasCategoriesData ? toCategories(categories.value) : undefined,
    moons: hasMoonsData ? toMoons(moons.value) : undefined,
    // The API does not take events: no need to send them back
    events: undefined,
    ...(hasWeeksData && { weekdays, weekStart }),
    worldId: props.world?.id
  }

  const { error } = await tryCatch(
    $fetch(`/api/calendars/${calendarSkeleton.value.id}`, { method: "PATCH", body: fetchBody })
  )

  if (error) {
    console.log(error.message)
    hasSaveError.value = true
    isUpdatingCalendar.value = false
    return
  }

  emit("on-saved")
  emit("on-close")
  isUpdatingCalendar.value = false
}

/**
 * Watch for name changes to display above
 */
const emit = defineEmits<{
  "on-changed-name": [calendarName: string]
  "on-saved": []
  "on-close": []
}>()

/** Hook to emit a debounced event for the changed skeleton name */
const handleNameChange = useDebounceFn(() => {
  emit("on-changed-name", calendarSkeleton.value.name)
}, 400)

function handleFormCancel() {
  emit("on-close")
}
</script>

<template>
  <template v-if="calendarSkeleton">
    <form class="h-full grid grid-rows-[1fr_auto]" @submit.prevent="handleSubmit">
      <UiTabs v-model:model-value="activeTab">
        <UiTabsList class="grid w-full h-auto gap-1 mb-4" :class="tabColumns">
          <UiTabsTrigger value="global" class="font-bold">
            <div class="flex items-center gap-1">
              <PhWrench size="18" weight="fill" />

              {{ $t("entity.calendar.actionDialog.tabs.general.title") }}
            </div>
          </UiTabsTrigger>
          <UiTabsTrigger value="months" class="font-bold">
            <div class="flex items-center gap-1">
              <PhCalendarDots size="18" weight="fill" />

              {{ $t("entity.calendar.actionDialog.tabs.months.title") }}
            </div>
          </UiTabsTrigger>
          <UiTabsTrigger v-if="hasSeasonsData" value="seasons" class="font-bold">
            <div class="flex items-center gap-1">
              <PhLeaf size="18" weight="fill" />

              {{ $t("entity.calendar.actionDialog.tabs.seasons.title") }}
            </div>
          </UiTabsTrigger>
          <UiTabsTrigger v-if="hasErasData" value="eras" class="font-bold">
            <div class="flex items-center gap-1">
              <PhHourglassMedium size="18" weight="fill" />

              {{ $t("entity.calendar.actionDialog.tabs.eras.title") }}
            </div>
          </UiTabsTrigger>
          <UiTabsTrigger v-if="hasLeapData" value="leapDays" class="font-bold">
            <div class="flex items-center gap-1">
              <PhCalendarPlus size="18" weight="fill" />

              {{ $t("entity.calendar.actionDialog.tabs.leapDays.title") }}
            </div>
          </UiTabsTrigger>
          <UiTabsTrigger v-if="hasWeeksData" value="weeks" class="font-bold">
            <div class="flex items-center gap-1">
              <PhListNumbers size="18" weight="fill" />

              {{ $t("entity.calendar.actionDialog.tabs.weeks.title") }}
            </div>
          </UiTabsTrigger>
          <UiTabsTrigger v-if="hasMoonsData" value="moons" class="font-bold">
            <div class="flex items-center gap-1">
              <PhMoon size="18" weight="fill" />

              {{ $t("entity.calendar.actionDialog.tabs.moons.title") }}
            </div>
          </UiTabsTrigger>
          <UiTabsTrigger v-if="hasCategoriesData" value="categories" class="font-bold">
            <div class="flex items-center gap-1">
              <PhTag size="18" weight="fill" />

              {{ $t("entity.calendar.actionDialog.tabs.categories.title") }}
            </div>
          </UiTabsTrigger>
        </UiTabsList>
        <UiTabsContent value="global" class="grid gap-4">
          <input
            id="new-calendar-name"
            ref="newCalendarName"
            v-model="calendarSkeleton.name"
            type="text"
            name="new-calendar-name"
            required
            :placeholder="$t('common.title')"
            class="w-full py-2 -mx-1 px-1 text-xl border-b bg-transparent focus-visible:outline-hidden hover:border-primary focus-visible:border-ring invalid:border-destructive"
            @input="handleNameChange"
          />

          <div class="-mx-1 px-1 grid gap-3">
            <UiLabel for="new-calendar-state">
              {{ $t("ui.contentState.label") }}
            </UiLabel>

            <InputContentState id="new-calendar-state" v-model="calendarSkeleton.state" />
          </div>

          <div class="-mx-1 grid gap-3">
            <UiLabel for="new-calendar-color">
              {{ $t("ui.colors.label") }}
            </UiLabel>

            <InputColor id="new-calendar-color" v-model="calendarSkeleton.color" />
          </div>
        </UiTabsContent>
        <UiTabsContent value="months">
          <CalendarInputMonthList
            v-model:model-value="calendarSkeleton.months"
            :has-weeks="hasWeeks"
          />
        </UiTabsContent>
        <UiTabsContent v-if="hasSeasonsData" value="seasons">
          <CalendarInputSeasons
            v-model="seasons"
            :months="calendarSkeleton.months"
            :leap-rules="storedLeapRules"
          />
        </UiTabsContent>
        <UiTabsContent v-if="hasErasData" value="eras">
          <CalendarInputEras
            v-model="eras"
            :months="calendarSkeleton.months"
            :leap-rules="storedLeapRules"
            :today="calendarSkeleton.today"
          />
        </UiTabsContent>
        <UiTabsContent v-if="hasLeapData" value="leapDays">
          <CalendarInputLeapRules
            v-model="leapRules"
            :months="calendarSkeleton.months"
            :today="calendarSkeleton.today"
          />
        </UiTabsContent>
        <UiTabsContent v-if="hasWeeksData" value="weeks">
          <CalendarInputWeeks
            v-model:weekdays="calendarSkeleton.weekdays!"
            v-model:week-start="calendarSkeleton.weekStart!"
            :today="calendarSkeleton.today"
            :months="sortedMonths"
            :leap-rules="storedLeapRules"
            :eras="storedEras"
          />
        </UiTabsContent>
        <UiTabsContent v-if="hasMoonsData" value="moons">
          <!-- Today in the new month order, so the preview starts on the right day -->
          <CalendarInputMoons
            v-model="moons"
            :months="sortedMonths"
            :leap-rules="storedLeapRules"
            :eras="storedEras"
            :today="movedToday ?? calendarSkeleton.today"
          />
        </UiTabsContent>
        <UiTabsContent v-if="hasCategoriesData" value="categories">
          <CalendarInputCategories v-model="categories" />
        </UiTabsContent>
      </UiTabs>

      <div class="grid gap-2 mt-4">
        <p
          v-if="removedTodayMonth"
          class="flex items-start gap-2 text-sm text-destructive"
          data-testid="month-has-today"
        >
          <PhWarning size="18" class="shrink-0" />
          {{ t("entity.calendar.updateDialog.monthHasToday", { month: removedTodayMonth }) }}
        </p>
        <p
          v-for="name in removedMonthsWithEras"
          :key="`removed-era-${name}`"
          class="flex items-start gap-2 text-sm text-destructive"
          data-testid="month-has-era"
        >
          <PhWarning size="18" class="shrink-0" />
          {{ t("entity.calendar.eras.removedMonth", { month: name }) }}
        </p>
        <p
          v-if="isTodayRemoved"
          class="flex items-start gap-2 text-sm text-destructive"
          data-testid="today-removed"
        >
          <PhWarning size="18" class="shrink-0" />
          {{ t("entity.calendar.eras.todayRemoved") }}
        </p>
        <p
          v-for="name in removedMonthsWithEvents"
          :key="`removed-${name}`"
          class="flex items-start gap-2 rounded-md border border-amber-500/60 p-3 text-sm"
          data-testid="month-has-events"
        >
          <PhWarning size="18" class="shrink-0 text-amber-500" />
          {{ t("entity.calendar.updateDialog.monthHasEvents", { month: name }) }}
        </p>
        <div
          v-if="strandedEvents.length"
          class="flex items-start gap-2 rounded-md border border-amber-500/60 p-3 text-sm"
          data-testid="stranded-events"
        >
          <PhWarning size="18" class="shrink-0 text-amber-500" />
          <div>
            <p>
              {{
                t(
                  "entity.calendar.updateDialog.stranded",
                  { count: strandedEvents.length },
                  strandedEvents.length
                )
              }}
            </p>
            <ul class="list-disc pl-5">
              <li
                v-for="event in strandedEvents.slice(0, STRANDED_LISTED)"
                :key="`stranded-${event.id}`"
              >
                {{ event.title }}
              </li>
              <li v-if="strandedEvents.length > STRANDED_LISTED" class="list-none -ml-5">
                {{
                  t("entity.calendar.updateDialog.strandedMore", {
                    count: strandedEvents.length - STRANDED_LISTED
                  })
                }}
              </li>
            </ul>
          </div>
        </div>
        <div
          v-if="brokenStrandedEvents.length"
          class="flex items-start gap-2 rounded-md border border-amber-500/60 p-3 text-sm"
          data-testid="broken-events"
        >
          <PhWarning size="18" class="shrink-0 text-amber-500" />
          <div>
            <p>
              {{
                t(
                  "entity.calendar.updateDialog.broken",
                  { count: brokenStrandedEvents.length },
                  brokenStrandedEvents.length
                )
              }}
            </p>
            <ul class="list-disc pl-5">
              <li
                v-for="event in brokenStrandedEvents.slice(0, STRANDED_LISTED)"
                :key="`broken-${event.id}`"
              >
                {{ event.title }}
              </li>
              <li v-if="brokenStrandedEvents.length > STRANDED_LISTED" class="list-none -ml-5">
                {{
                  t("entity.calendar.updateDialog.strandedMore", {
                    count: brokenStrandedEvents.length - STRANDED_LISTED
                  })
                }}
              </li>
            </ul>
          </div>
        </div>
        <p v-if="hasOrphansHint" class="text-sm text-muted-foreground" data-testid="orphans-hint">
          {{ t("entity.calendar.updateDialog.orphansHint") }}
        </p>
        <div
          v-if="categoriesWithEvents.length"
          class="flex items-start gap-2 rounded-md border border-amber-500/60 p-3 text-sm"
          data-testid="category-events"
        >
          <PhWarning size="18" class="shrink-0 text-amber-500" />
          <div>
            <p>{{ t("entity.calendar.updateDialog.categoryEvents") }}</p>
            <ul class="list-disc pl-5">
              <li
                v-for="{ category, count } in categoriesWithEvents"
                :key="`deleted-${category.id}`"
              >
                {{
                  t(
                    "entity.calendar.updateDialog.categoryEventCount",
                    { category: category.name, count },
                    count
                  )
                }}
              </li>
            </ul>
          </div>
        </div>
        <p v-if="hasSaveError" class="text-sm text-destructive" data-testid="save-error">
          {{ t("entity.calendar.updateDialog.saveError") }}
        </p>
      </div>

      <footer class="flex justify-end gap-2 mt-6">
        <UiButton type="button" variant="destructive" @click="handleFormCancel">
          {{ $t("ui.action.cancel") }}
        </UiButton>

        <UiButton type="submit" :disabled="!validSkeleton || isUpdatingCalendar">
          <Transition name="fade">
            <PhCircleNotch v-if="isUpdatingCalendar" size="20" class="opacity-50 animate-spin" />
          </Transition>

          {{ $t("ui.action.save") }}
        </UiButton>
      </footer>
    </form>
  </template>
</template>
