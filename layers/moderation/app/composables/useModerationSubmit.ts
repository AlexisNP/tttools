import type { ModerationIssue } from "@@/models/Moderation"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

type IssueCode = ModerationIssue["code"]

export function useModerationSubmit(options: {
  issueCodes: IssueCode[]
  refusalTitle?: () => string
  refusalText: (code: string | undefined) => string
  onDone: () => unknown
}) {
  const { t } = useI18n()
  const { toast } = useToast()

  const sending = ref<string | null>(null)
  const issue = ref<IssueCode | null>(null)

  async function submit(key: string, send: () => Promise<unknown>, done: string): Promise<boolean> {
    if (sending.value) return false
    sending.value = key
    const { error } = await tryCatch(send())
    sending.value = null

    if (!error) {
      toast({ title: done, variant: "success", duration: ToastLifetime.SHORT })
      await options.onDone()
      return true
    }

    const code = errorIssues(error)[0]?.code
    const formIssue = options.issueCodes.find((value) => value === code)
    if (formIssue) {
      issue.value = formIssue
      return false
    }
    toast({
      title: options.refusalTitle?.() ?? t("admin.detail.errors.title"),
      description: options.refusalText(code),
      variant: "destructive",
      duration: ToastLifetime.MEDIUM
    })
    return false
  }

  return { sending, issue, submit }
}
