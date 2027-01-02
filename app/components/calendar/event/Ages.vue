<script lang="ts" setup>
import { PhUsers } from "@phosphor-icons/vue"
import type { CalendarEvent } from "@@/models/CalendarEvent"

const SHOWN_AT_ONCE = 4

const { event } = defineProps<{
  event: Pick<CalendarEvent, "startDate" | "endDate">
}>()
const emit = defineEmits<{ "query:close-popover": [] }>()

const { getCharacterAgesDuring, selectDate, areDatesIdentical } = useCalendar()
const { pinnedCharacters, sidebarTab, sidebarDate, details } = storeToRefs(useCalendar())
const { openSidebar } = useUiStore()
const { isLg } = useScreen()

const titleId = useId()

const isSeeingAllAges = computed(
  () =>
    isLg.value &&
    sidebarTab.value === "ages" &&
    areDatesIdentical(sidebarDate.value, event.startDate)
)

function seeAllAges() {
  if (isSeeingAllAges.value) return
  selectDate(event.startDate)
  sidebarTab.value = "ages"
  if (isLg.value) return
  details.value?.anchor.focus({ preventScroll: true })
  emit("query:close-popover")
  openSidebar("lg")
}
</script>

<template>
  <section class="mt-2 grid gap-2" data-testid="event-ages">
    <hr class="border-border" />
    <div v-if="pinnedCharacters.length">
      <p :id="titleId" class="text-sm font-semibold">
        {{ $t("entity.character.ages.duringEvent") }}
      </p>
      <ul
        class="-mx-1.5 px-1.5 lg:max-h-46 lg:overflow-y-auto"
        :aria-labelledby="titleId"
        :tabindex="pinnedCharacters.length > SHOWN_AT_ONCE ? 0 : undefined"
      >
        <li
          v-for="character in pinnedCharacters"
          :key="character.id"
          class="border-b border-current/25"
          data-testid="event-ages-row"
        >
          <CalendarCharacterAge
            :character
            :ages="getCharacterAgesDuring(character, event)"
            @go="emit('query:close-popover')"
          />
        </li>
      </ul>
    </div>
    <UiButton
      size="xs"
      variant="outline"
      class="justify-self-start gap-1.5 border-current/30 hover:bg-current/15 active:bg-current/30 aria-disabled:pointer-events-none aria-disabled:opacity-50"
      :aria-disabled="isSeeingAllAges"
      data-testid="event-ages-all"
      @click="seeAllAges"
    >
      <PhUsers size="16" aria-hidden="true" />
      {{ $t("entity.character.ages.seeAll") }}
    </UiButton>
  </section>
</template>
