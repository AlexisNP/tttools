<script lang="ts" setup>
import type { Calendar } from "@@/models/CalendarConfig"

/**
 * The calendar page's edit dialog: the calendar as the page loaded it, in full (categories
 * included). Once saved, the calendar is loaded again, and the page shows the changes where it
 * is (the viewed month stays).
 */
const { toggleEditCalendar, setActiveCalendar } = useCalendar()
const { isEditCalendarOpen } = storeToRefs(useCalendar())

/** The page's calendar (pages/calendars/[id].vue) */
const { data: loaded } = useNuxtData<{ data: Calendar | null }>("active-calendar")
const calendar = computed(() => loaded.value?.data ?? null)

async function reloadCalendar() {
  const id = calendar.value?.id
  if (!id) return

  const { data } = await tryCatch(
    $fetch<{ data: Calendar | null }>("/api/calendars/query", { query: { id, full: true } })
  )
  if (!data?.data) return

  loaded.value = data
  setActiveCalendar(data.data)
}

async function handleSaved() {
  await reloadCalendar()
  toggleEditCalendar(false)
}
</script>

<template>
  <CalendarDialogUpdate
    :calendar
    :world="calendar?.world ?? null"
    :modal-state="isEditCalendarOpen"
    @on-saved="handleSaved"
    @on-close="toggleEditCalendar(false)"
  />
</template>
