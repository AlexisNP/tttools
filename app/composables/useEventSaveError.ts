import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

const TEXTS = "entity.calendar.event.editErrors"

function isCancelled(error: unknown): boolean {
  return ((error as { cause?: Error } | null)?.cause ?? (error as Error))?.name === "AbortError"
}

export function useEventSaveError() {
  const { t, te } = useI18n()
  const { toast } = useToast()
  const { tellIfBanned } = useAccountBan()

  function tellSaveError(error: unknown) {
    if (isCancelled(error) || tellIfBanned(error)) return

    const texts = errorIssues(error)
      .map(({ path, code }) => `${TEXTS}.${path[1]}_${code}`)
      .filter((key) => te(key))
    for (const text of texts.length ? texts : [`${TEXTS}.unknown`]) {
      toast({
        title: t(`${TEXTS}.toastTitle`),
        variant: "destructive",
        description: t(text),
        duration: ToastLifetime.MEDIUM
      })
    }
  }

  return { tellSaveError }
}
