import { h } from "vue"
import type { Calendar } from "@@/models/CalendarConfig"
import { Progress } from "@/components/ui/progress"
import { toast, ToastLifetime } from "@/components/ui/toast/use-toast"

/**
 * How long the import waits, once the calendar is created, before opening it: long enough to
 * read the toast saying so
 */
export const IMPORT_OPEN_DELAY = 1500

/** A file the import refused, and what to tell the user about it */
class CalendarImportFailure extends Error {
  constructor(readonly problem: CalendarImportProblem) {
    super(`Calendar import failed: ${problem.code}`)
  }
}

/** The validation issues of an API refusal (401 with `data.errors`), if it is one */
function apiIssues(error: unknown): CalendarImportIssue[] | null {
  const refusal = error as { statusCode?: number; data?: { data?: { errors?: unknown } } } | null
  const issues = refusal?.statusCode === 401 ? refusal.data?.data?.errors : null
  return Array.isArray(issues) ? issues : null
}

/**
 * The words naming where a calendar's problem is: the calendar as a whole, one of its settings,
 * one item of a list (an event by its title too, when it has one), or the list itself (too long)
 */
function sectionKey(problem: Extract<CalendarImportProblem, { code: "invalid_calendar" }>) {
  const { section, number, title } = problem
  if (!section) return "calendar"
  if (section === "name" || section === "today" || section === "weeks") return section
  if (!number) return `${section}List`
  return section === "events" && title ? "eventTitled" : section
}

/**
 * Imports calendar files, one at a time: reads the file (JSON, or a zip of it), checks it,
 * creates its calendar as a draft in the world, then opens it. A toast follows each stage with
 * a progress bar, then says how it went; the calendar opens a moment after, so that the user
 * can read it.
 */
export function useCalendarImport() {
  const { t } = useI18n()
  const { tellIfBanned } = useAccountBan()

  /** Whether a file is being imported, until its calendar opens */
  const importing = ref(false)
  /** The toast of the last import, until the next one */
  let lastToast: ReturnType<typeof toast> | null = null

  /** What to tell the user of a problem with a file */
  function problemText(problem: CalendarImportProblem): string {
    if (problem.code === "world_full") return t("entity.calendar.createDialog.full")
    if (problem.code !== "invalid_calendar") {
      return t(`entity.calendar.import.problems.${problem.code}`)
    }

    const where = t(`entity.calendar.import.sections.${sectionKey(problem)}`, {
      number: problem.number ?? "",
      title: problem.title ?? ""
    })
    const text = t("entity.calendar.import.problems.invalid_calendar", { where })
    return problem.more
      ? `${text} ${t("entity.calendar.import.problems.more", { count: problem.more }, problem.more)}`
      : text
  }

  /**
   * Imports `file` into world `worldId`. Resolves once the calendar opens (true), or once the
   * toast says why the file cannot be imported (false); does nothing while another file is
   * being imported.
   */
  async function importCalendar(file: File, worldId: number): Promise<boolean> {
    if (importing.value) return false
    importing.value = true

    /** The toast's description while it works: the file, and how far along the import is */
    const progressOf = (value: number) =>
      h("span", { class: "grid gap-2" }, [
        h("span", { class: "break-all" }, file.name),
        h(Progress, { modelValue: value, "data-testid": "import-progress" })
      ])
    // The last import's toast goes: after a refused file, the GM tries another one
    lastToast?.dismiss()
    const progress = toast({
      title: t("entity.calendar.import.reading"),
      description: progressOf(10),
      duration: Number.POSITIVE_INFINITY
    })
    lastToast = progress
    const show = (title: string, value: number) =>
      progress.update({ id: progress.id, title, description: progressOf(value) })

    try {
      const read = await readCalendarFile(file)

      show(t("entity.calendar.import.checking"), 30)
      const result = fromCalendarExport(await withSafeDescriptions(read), worldId)
      if (!result.success) {
        throw new CalendarImportFailure(calendarImportProblem(result.issues, read))
      }

      const count = result.data.events?.length ?? 0
      show(t("entity.calendar.import.creating", { count }, count), 60)
      let response: { data: Calendar | null } | undefined
      try {
        // The route answers with the Supabase envelope of the new row
        response = await $fetch<{ data: Calendar | null }>("/api/calendars/create", {
          method: "POST",
          body: result.data
        })
      } catch (error) {
        // The API checks what the file could not: the events' dates against the months
        const issues = apiIssues(error)
        if (issues) throw new CalendarImportFailure(calendarImportProblem(issues, read))
        throw error
      }
      const id = response?.data?.id
      if (!id) throw new Error("The new calendar came back without an id")

      progress.update({
        id: progress.id,
        title: t("entity.calendar.import.done"),
        description: t("entity.calendar.import.opening", { name: result.data.name }),
        variant: "success",
        duration: ToastLifetime.LONG
      })
      await new Promise((resolve) => setTimeout(resolve, IMPORT_OPEN_DELAY))
      await navigateTo(`/my/calendars/${id}`)
      return true
    } catch (error) {
      if (tellIfBanned(error)) {
        progress.dismiss()
        return false
      }

      const problem: CalendarImportProblem =
        error instanceof CalendarImportFailure
          ? error.problem
          : error instanceof CalendarFileError
            ? { code: error.problem }
            : { code: "unknown" }
      progress.update({
        id: progress.id,
        title: t("entity.calendar.import.failed"),
        description: problemText(problem),
        variant: "destructive",
        duration: ToastLifetime.LONG
      })
      return false
    } finally {
      importing.value = false
    }
  }

  return { importing: readonly(importing), importCalendar }
}
