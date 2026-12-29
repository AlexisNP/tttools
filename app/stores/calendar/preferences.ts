import type { CalendarStructure } from "./structure"

type PreferenceEntries<T> = [calendarId: number, value: T][]

export function useCalendarPreference<T>(
  activeCalendar: CalendarStructure["activeCalendar"],
  entries: WritableComputedRef<PreferenceEntries<T>>,
  max = Infinity
) {
  const preference = computed<T | undefined>(
    () => entries.value.find(([id]) => id === activeCalendar.value?.id)?.[1]
  )

  function setPreference(value: T | undefined) {
    const id = activeCalendar.value?.id
    if (!id) return
    const others = entries.value.filter(([calendarId]) => calendarId !== id)
    const kept: PreferenceEntries<T> = value === undefined ? others : [...others, [id, value]]
    entries.value = kept.slice(-max)
  }

  return { preference, setPreference }
}

export function useCalendarFlag(
  activeCalendar: CalendarStructure["activeCalendar"],
  stored: Ref<number[]>,
  max?: number
) {
  const entries = computed<PreferenceEntries<true>>({
    get: () =>
      Array.isArray(stored.value) ? stored.value.map((id): [number, true] => [id, true]) : [],
    set: (flagged) => {
      stored.value = flagged.map(([id]) => id)
    }
  })
  const { preference, setPreference } = useCalendarPreference(activeCalendar, entries, max)

  const flag = computed<boolean>(() => preference.value ?? false)

  function setFlag(on: boolean) {
    setPreference(on || undefined)
  }

  return { flag, setFlag }
}
