<script lang="ts" setup>
import { PhCircleNotch, PhWarning } from "@phosphor-icons/vue"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

const { date, isBanned } = defineProps<{ date: string; isBanned?: boolean }>()
const emit = defineEmits<{ restored: [] }>()

const { t } = useI18n()
const { toast } = useToast()
const { auth } = useSupabaseClient()
const { restore } = useAccountDeletion()

const titleId = useId()
const isRestoring = ref(false)

async function handleRestore() {
  if (isRestoring.value) return
  isRestoring.value = true
  const { error } = await tryCatch(restore())
  isRestoring.value = false

  if (error) return fail()
  toast({
    title: t(isBanned ? "account.restore.doneBanned" : "account.restore.done"),
    variant: "success",
    duration: ToastLifetime.LONG
  })
  emit("restored")
}

async function handleSignOut() {
  const { error } = await auth.signOut()
  if (error) fail()
}

function fail() {
  toast({ title: t("account.failed"), variant: "destructive", duration: ToastLifetime.LONG })
}
</script>

<template>
  <section
    :aria-labelledby="titleId"
    class="grain grid gap-4 rounded-lg border border-warning bg-warning-muted p-4 text-warning-foreground md:p-7"
    data-testid="account-closed"
  >
    <div class="grid gap-1.5">
      <div class="flex items-center gap-2.5">
        <PhWarning size="20" weight="bold" class="shrink-0" aria-hidden="true" />
        <Heading :id="titleId" level="h2" tabindex="-1" class="outline-hidden">
          {{ $t("account.closed.title") }}
        </Heading>
      </div>
      <p class="max-w-prose">{{ $t("account.closed.text", { date }) }}</p>
    </div>

    <div class="grid gap-2 sm:flex">
      <UiButton
        type="button"
        class="gap-2"
        :disabled="isRestoring"
        data-testid="account-restore"
        @click="handleRestore"
      >
        <PhCircleNotch v-if="isRestoring" size="18" class="animate-spin" aria-hidden="true" />
        {{ $t("account.restore.action") }}
      </UiButton>
      <UiButton
        type="button"
        variant="outline"
        class="bg-card text-foreground"
        data-testid="account-sign-out"
        @click="handleSignOut"
      >
        {{ $t("ui.sidebarMenu.logout") }}
      </UiButton>
    </div>
  </section>
</template>
