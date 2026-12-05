import type { Calendar } from "@@/models/CalendarConfig"
// Types only: the templates themselves load with the chooser, which hands them over
import type { CalendarTemplate, TemplateLocale } from "#shared/utils/calendar/templates"

/**
 * Creates calendars from templates, one at a time: the template builds its calendar in the
 * user's language, the API creates it in the world, and the GM lands on it, ready to edit.
 */
export function useCalendarTemplates() {
  const { locale } = useI18n()

  /** Id of the template whose calendar is being created, if any */
  const creatingTemplate = ref<string | null>(null)

  /** The user's language, as templates know it (English unless French) */
  const templateLocale = computed<TemplateLocale>(() => (locale.value === "fr" ? "fr" : "en"))

  /**
   * Creates `template`'s calendar in world `worldId`, then opens it. Rejects when the API
   * refuses it (the chooser says so); does nothing while another calendar is being created.
   */
  async function createFromTemplate(template: CalendarTemplate, worldId: number): Promise<void> {
    if (creatingTemplate.value) return
    creatingTemplate.value = template.id

    try {
      const calendar = template.build({
        locale: templateLocale.value,
        now: new Date(),
        random: Math.random
      })
      // The route answers with the Supabase envelope of the new row
      const response = await $fetch<{ data: Calendar | null }>("/api/calendars/create", {
        method: "POST",
        body: { ...calendar, worldId }
      })
      const id = response?.data?.id
      if (!id) throw new Error("The new calendar came back without an id")

      await navigateTo(`/my/calendars/${id}`)
    } finally {
      creatingTemplate.value = null
    }
  }

  return { creatingTemplate: readonly(creatingTemplate), templateLocale, createFromTemplate }
}
