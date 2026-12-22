<script lang="ts" setup>
import { PhCircleNotch } from "@phosphor-icons/vue"
import type { AccountDeletion } from "@@/models/Account"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

const DAY = 24 * 60 * 60 * 1000

const { days } = defineProps<{ days: number }>()
const emit = defineEmits<{ closed: [deletion: AccountDeletion] }>()

const { t, locale } = useI18n()
const { toast } = useToast()
const { close } = useAccountDeletion()

const isOpen = ref(false)
const isClosing = ref(false)
const dueAt = ref("")
const date = computed(() => formatFullDay(dueAt.value, locale.value))

function setOpen(open: boolean) {
  if (isClosing.value) return
  if (open) dueAt.value = new Date(Date.now() + days * DAY).toISOString()
  isOpen.value = open
}

async function confirm() {
  if (isClosing.value) return
  isClosing.value = true
  const { data: deletion } = await tryCatch(close())
  isClosing.value = false

  if (!deletion) {
    toast({ title: t("account.failed"), variant: "destructive", duration: ToastLifetime.LONG })
    return
  }
  isOpen.value = false
  emit("closed", deletion)
}
</script>

<template>
  <UiAlertDialog :open="isOpen" @update:open="setOpen">
    <UiAlertDialogTrigger as-child>
      <UiButton type="button" variant="destructive" data-testid="account-delete">
        {{ $t("account.delete.action") }}
      </UiButton>
    </UiAlertDialogTrigger>

    <UiAlertDialogContent class="max-w-xl"
      ><div class="grid gap-4" data-testid="account-delete-dialog">
        <UiAlertDialogTitle>{{ $t("account.dialog.title") }}</UiAlertDialogTitle>
        <UiAlertDialogDescription class="text-base text-foreground">
          {{ $t("account.dialog.text", { date }) }}
        </UiAlertDialogDescription>

        <AccountExportButton class="sm:justify-self-start" />

        <footer class="flex flex-wrap justify-between gap-2 border-t border-border pt-4">
          <UiAlertDialogCancel class="mt-0" :disabled="isClosing">
            {{ $t("ui.action.back") }}
          </UiAlertDialogCancel>
          <UiButton
            type="button"
            variant="destructive"
            class="gap-2"
            :disabled="isClosing"
            data-testid="account-delete-confirm"
            @click="confirm"
          >
            <PhCircleNotch v-if="isClosing" size="18" class="animate-spin" aria-hidden="true" />
            {{ $t("account.delete.action") }}
          </UiButton>
        </footer>
      </div></UiAlertDialogContent
    >
  </UiAlertDialog>
</template>
