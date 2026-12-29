import type { Ref } from "vue"
import type { CalendarMonth } from "@@/models/CalendarMonth"
import { followRemovedMonths, seasonMonthIndex, type FormSeason } from "~/utils/calendar/seasonForm"

/**
 * Keeps a form's seasons on its months: a removed month hands its seasons over to their next
 * month, or takes them with it (see `followRemovedMonths`). Set up by the form rather than
 * the seasons input, which is only mounted while its tab is open.
 */
export function useSeasonsFollowMonths(seasons: Ref<FormSeason[]>, months: () => CalendarMonth[]) {
  watch(
    () => [...months()],
    (newMonths, oldMonths) => {
      if (seasons.value.some((season) => seasonMonthIndex(season, newMonths) < 0)) {
        seasons.value = followRemovedMonths(seasons.value, oldMonths, newMonths)
      }
    }
  )
}
