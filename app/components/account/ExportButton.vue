<script lang="ts" setup>
import { PhCircleNotch, PhDownloadSimple } from "@phosphor-icons/vue"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

const { t } = useI18n()
const { toast } = useToast()
const { exporting, exportAccount } = useAccountExport()

async function handleExport() {
  if (exporting.value) return
  const { data, error } = await tryCatch(exportAccount())
  if (error) {
    toast({
      title: t("account.export.failed"),
      variant: "destructive",
      duration: ToastLifetime.LONG
    })
    return
  }

  const { skipped } = data
  toast({
    title: t("account.export.done"),
    description: skipped.length
      ? t("account.export.skipped", { files: skipped.join(", ") })
      : undefined,
    variant: skipped.length ? "warning" : "success",
    duration: skipped.length ? ToastLifetime.LONG : ToastLifetime.MEDIUM
  })
}
</script>

<template>
  <UiButton
    type="button"
    variant="outline"
    class="gap-2"
    :aria-disabled="exporting"
    data-testid="account-export"
    @click="handleExport"
  >
    <PhCircleNotch v-if="exporting" size="18" class="animate-spin" aria-hidden="true" />
    <PhDownloadSimple v-else size="18" aria-hidden="true" />
    {{ $t("account.export.action") }}
  </UiButton>
</template>
