import type { APIError } from "@@/models/Errors"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

export function useAccountBan() {
  const { t } = useI18n()
  const { toast } = useToast()

  function tellIfBanned(error: unknown): boolean {
    const body = (error as { data?: APIError } | null)?.data
    if (!body?.data?.errors?.some(({ code }) => code === "account_banned")) return false

    toast({
      title: t("account.banned.refused.title"),
      description: t("account.banned.refused.text"),
      variant: "destructive",
      duration: ToastLifetime.LONG
    })
    return true
  }

  return { tellIfBanned }
}
