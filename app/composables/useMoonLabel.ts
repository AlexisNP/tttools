import type { MoonOnDay } from "@/stores/CalendarStore"

/**
 * A moon's phase on a day in words, translated: "Semetos: full moon", "Nox (private): new moon".
 * The month view's day tiles and the sidebar's dates say it the same way.
 */
export function useMoonLabel() {
  const { t } = useI18n()

  return function moonLabel({ moon, phase }: MoonOnDay): string {
    const key = moon.hidden ? "privatePhaseOf" : "phaseOf"
    return t(`entity.calendar.moons.${key}`, {
      moon: moon.name,
      phase: t(`entity.calendar.moons.phases.${phase.name}`)
    })
  }
}
