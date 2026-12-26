<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import { CALENDAR_NAME_MAX, areValidWeekdays, type Calendar } from "@@/models/CalendarConfig"
import {
  PhAlarm,
  PhCalendarDots,
  PhCalendarPlus,
  PhCircleNotch,
  PhHourglassMedium,
  PhLeaf,
  PhListNumbers,
  PhMoon,
  PhTag,
  PhWrench
} from "@phosphor-icons/vue"
import {
  areValidFormLeapRules,
  areValidFormMonths,
  toLeapRules,
  type FormLeapRule
} from "~/utils/leapRuleForm"
import { areValidFormSeasons, toSeasons, type FormSeason } from "~/utils/seasonForm"
import { areValidFormEras, toEras, type FormEra } from "~/utils/eraForm"
import { isYearInRange } from "@@/models/Date"
import { isRemovedDay } from "@@/models/Era"
import { areValidFormCategories, toCategories, type FormCategory } from "~/utils/categoryForm"
import { areValidFormMoons, toMoons, type FormMoon } from "~/utils/moonForm"

const props = defineProps<{
  worldId: number
}>()

// Fresh arrays and objects on each mount: the form edits them in place
const calendarSkeleton = ref<Calendar>({
  name: "",
  today: { day: 1, month: 0, year: 0 },
  months: [],
  weekdays: [],
  weekStart: 0,
  events: [],
  categories: [],
  state: "draft",
  color: "white"
})

/** Leap rules point to month objects while edited (see FormLeapRule) */
const leapRules = ref<FormLeapRule[]>([])
/** The leap rules as stored: months by their index in the list, which is the calendar order */
const storedLeapRules = computed(() => toLeapRules(leapRules.value, calendarSkeleton.value.months))

/** Seasons point to their first month object while edited (see FormSeason) */
const seasons = ref<FormSeason[]>([])
useSeasonsFollowMonths(seasons, () => calendarSkeleton.value.months)

/** Eras point to their dates' month objects while edited (see FormEra) */
const eras = ref<FormEra[]>([])
/** The eras as stored: months by index, in the order they start */
const storedEras = computed(() => toEras(eras.value, calendarSkeleton.value.months))

/** The new calendar's event categories */
const categories = ref<FormCategory[]>([])

/** The new calendar's moons, in the order they are shown */
const moons = ref<FormMoon[]>([])

/** Extra days can only be outside the week when the calendar has weeks */
const hasWeeks = computed(() => (calendarSkeleton.value.weekdays?.length ?? 0) > 0)

type FormTabs =
  "global" | "months" | "seasons" | "eras" | "leapDays" | "today" | "weeks" | "moons" | "categories"
const activeTab = ref<FormTabs>("global")

const newCalendarName = shallowRef<ComponentPublicInstance>()
useFocus(newCalendarName, { initialValue: true })

/**
 * === Current date ===
 */
// If the months data change, just reset today's month
// This is a failsafe mainly because of 1) month positions and 2) month names
watch(
  calendarSkeleton.value.months,
  () => {
    calendarSkeleton.value.today.month = 0
  },
  { deep: true }
)

/**
 * === Form Validation ===
 */

/**
 * Whether the skeleton has valid month data: a regular month at least, each month of a length
 * that suits its kind, leap rules, seasons and eras that fit them, and today on a day that
 * exists
 */
const validSkeletonMonths = computed(
  () =>
    areValidFormMonths(calendarSkeleton.value.months) &&
    areValidFormLeapRules(leapRules.value, calendarSkeleton.value.months) &&
    areValidFormSeasons(seasons.value, calendarSkeleton.value.months, storedLeapRules.value) &&
    areValidFormEras(eras.value, calendarSkeleton.value.months, storedLeapRules.value) &&
    isYearInRange(calendarSkeleton.value.today.year) &&
    !isRemovedDay(calendarSkeleton.value.today, storedEras.value)
)

/** Whether the skeleton has a valid name */
const validSkeletonGeneral = computed(() => calendarSkeleton.value.name)

/** Whether the weeks are valid: none, or enough distinct named days */
const validSkeletonWeeks = computed(() => areValidWeekdays(calendarSkeleton.value.weekdays ?? []))

/** Whether the categories are valid: distinct names, 50 at most */
const validSkeletonCategories = computed(() => areValidFormCategories(categories.value))

/** Whether the moons are valid: their own fields, distinct names, 8 at most */
const validSkeletonMoons = computed(() => areValidFormMoons(moons.value))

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
const isCreatingCalendar = ref<boolean>(false)
const saveErrorKey = ref<string | null>(null)
const { tellIfBanned } = useAccountBan()

async function handleSubmit() {
  isCreatingCalendar.value = true
  saveErrorKey.value = null

  const { error } = await tryCatch(
    $fetch("/api/calendars/create", {
      method: "POST",
      body: {
        ...calendarSkeleton.value,
        leapRules: storedLeapRules.value,
        // Months by index too, in the order they start
        seasons: toSeasons(seasons.value, calendarSkeleton.value.months),
        eras: storedEras.value,
        categories: toCategories(categories.value),
        moons: toMoons(moons.value),
        worldId: props.worldId
      }
    })
  )

  if (error) {
    if (!tellIfBanned(error)) {
      saveErrorKey.value = isLimitReached(error)
        ? "entity.calendar.createDialog.full"
        : "entity.calendar.templatesDialog.createError"
    }
    isCreatingCalendar.value = false
    return
  }

  emit("on-close")
  isCreatingCalendar.value = false
}

/**
 * Watch for name changes to display above
 */
const emit = defineEmits<{
  "on-changed-name": [calendarName: string]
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
        <!-- 2 per row on phones, 3 from md: nine labels do not fit in one row -->
        <UiTabsList class="grid w-full h-auto grid-cols-2 md:grid-cols-3 gap-1 mb-4">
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
          <UiTabsTrigger value="seasons" class="font-bold">
            <div class="flex items-center gap-1">
              <PhLeaf size="18" weight="fill" />

              {{ $t("entity.calendar.actionDialog.tabs.seasons.title") }}
            </div>
          </UiTabsTrigger>
          <UiTabsTrigger value="eras" class="font-bold">
            <div class="flex items-center gap-1">
              <PhHourglassMedium size="18" weight="fill" />

              {{ $t("entity.calendar.actionDialog.tabs.eras.title") }}
            </div>
          </UiTabsTrigger>
          <UiTabsTrigger value="leapDays" class="font-bold">
            <div class="flex items-center gap-1">
              <PhCalendarPlus size="18" weight="fill" />

              {{ $t("entity.calendar.actionDialog.tabs.leapDays.title") }}
            </div>
          </UiTabsTrigger>
          <UiTabsTrigger value="today" class="font-bold">
            <div class="flex items-center gap-1">
              <PhAlarm size="18" weight="fill" />

              {{ $t("entity.calendar.actionDialog.tabs.today.title") }}
            </div>
          </UiTabsTrigger>
          <UiTabsTrigger value="weeks" class="font-bold">
            <div class="flex items-center gap-1">
              <PhListNumbers size="18" weight="fill" />

              {{ $t("entity.calendar.actionDialog.tabs.weeks.title") }}
            </div>
          </UiTabsTrigger>
          <UiTabsTrigger value="moons" class="font-bold">
            <div class="flex items-center gap-1">
              <PhMoon size="18" weight="fill" />

              {{ $t("entity.calendar.actionDialog.tabs.moons.title") }}
            </div>
          </UiTabsTrigger>
          <UiTabsTrigger value="categories" class="font-bold">
            <div class="flex items-center gap-1">
              <PhTag size="18" weight="fill" />

              {{ $t("entity.calendar.actionDialog.tabs.categories.title") }}
            </div>
          </UiTabsTrigger>
        </UiTabsList>
        <UiTabsContent value="global" class="grid gap-4">
          <InputTitleField
            id="new-calendar-name"
            ref="newCalendarName"
            v-model="calendarSkeleton.name"
            name="new-calendar-name"
            required
            :maxlength="CALENDAR_NAME_MAX"
            :placeholder="$t('common.title')"
            @input="handleNameChange"
          />

          <div class="-mx-1 px-1 grid gap-3">
            <UiLabel for="new-calendar-state">
              {{ $t("ui.contentState.label") }}
            </UiLabel>

            <InputContentState
              id="new-calendar-state"
              kind="calendar"
              v-model="calendarSkeleton.state"
            />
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
        <UiTabsContent value="seasons">
          <CalendarInputSeasons
            v-model="seasons"
            :months="calendarSkeleton.months"
            :leap-rules="storedLeapRules"
          />
        </UiTabsContent>
        <UiTabsContent value="eras">
          <CalendarInputEras
            v-model="eras"
            :months="calendarSkeleton.months"
            :leap-rules="storedLeapRules"
            :today="calendarSkeleton.today"
          />
        </UiTabsContent>
        <UiTabsContent value="leapDays">
          <CalendarInputLeapRules
            v-model="leapRules"
            :months="calendarSkeleton.months"
            :today="calendarSkeleton.today"
          />
        </UiTabsContent>
        <UiTabsContent value="today">
          <CalendarInputTodaySelect
            v-model:model-value="calendarSkeleton.today"
            :available-months="calendarSkeleton.months"
            :leap-rules="storedLeapRules"
            :eras="storedEras"
          />
        </UiTabsContent>
        <UiTabsContent value="weeks">
          <!-- The months' list order is their final order, as in the "Today" tab -->
          <CalendarInputWeeks
            v-model:weekdays="calendarSkeleton.weekdays!"
            v-model:week-start="calendarSkeleton.weekStart!"
            :today="calendarSkeleton.today"
            :months="calendarSkeleton.months"
            :leap-rules="storedLeapRules"
            :eras="storedEras"
          />
        </UiTabsContent>
        <UiTabsContent value="moons">
          <!-- The months' list order is their final order, as in the "Today" tab -->
          <CalendarInputMoons
            v-model="moons"
            :months="calendarSkeleton.months"
            :leap-rules="storedLeapRules"
            :eras="storedEras"
            :today="calendarSkeleton.today"
          />
        </UiTabsContent>
        <UiTabsContent value="categories">
          <CalendarInputCategories v-model="categories" />
        </UiTabsContent>
      </UiTabs>

      <div>
        <FieldError v-if="saveErrorKey" class="mt-4" data-testid="save-error">
          {{ $t(saveErrorKey) }}
        </FieldError>

        <footer class="flex justify-end gap-2 mt-6">
          <UiButton type="button" variant="destructive" @click="handleFormCancel">
            {{ $t("ui.action.cancel") }}
          </UiButton>

          <UiButton type="submit" :disabled="!validSkeleton || isCreatingCalendar">
            <Transition name="fade">
              <PhCircleNotch v-if="isCreatingCalendar" size="20" class="opacity-50 animate-spin" />
            </Transition>

            {{ $t("ui.action.save") }}
          </UiButton>
        </footer>
      </div>
    </form>
  </template>
</template>
