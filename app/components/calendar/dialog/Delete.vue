<script lang="ts" setup>
import { PhCircleNotch } from "@phosphor-icons/vue"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"
import type { Calendar } from "@@/models/CalendarConfig"

const { toast } = useToast()
const { t } = useI18n()

const props = defineProps<{
  modalState: boolean
  calendar: Calendar | null
  replacement?: string
}>()

const isLoading = ref<boolean>(false)

const emit = defineEmits(["on-close"])

async function handleAction(): Promise<void> {
  if (isLoading.value) return
  if (!props.calendar) return

  isLoading.value = true

  const { error } = await tryCatch(
    $fetch(`/api/calendars/${props.calendar.id}`, { method: "DELETE" })
  )

  if (error) {
    toast({
      title: error.message,
      variant: "destructive"
    })
    isLoading.value = false
    return
  }

  toast({
    title: t("entity.calendar.deletedToast.title", { calendar: props.calendar.name }),
    variant: "success",
    duration: ToastLifetime.SHORT
  })

  emit("on-close")
  isLoading.value = false
}

/**
 * Prevents the modal from closing if's still loading
 *
 * @param e The closing event (can be keydown or click)
 */
function handleClosing() {
  if (!isLoading.value) {
    emit("on-close")
  }
}
</script>

<template>
  <UiAlertDialog :open="modalState">
    <UiAlertDialogContent
      :disable-outside-pointer-events="true"
      :trap-focus="true"
      @escape-key-down="handleClosing"
      @focus-outside="handleClosing"
      @interact-outside="handleClosing"
      @pointer-down-outside="handleClosing"
      @close-auto-focus="(e) => e.preventDefault()"
    >
      <UiAlertDialogTitle>
        {{ $t("entity.calendar.deleteDialog.title") }}
      </UiAlertDialogTitle>

      <UiAlertDialogDescription>
        {{ $t("entity.calendar.deleteDialog.subtitle") }}
        {{ $t("entity.calendar.deleteDialog.relationships") }}
        <span
          v-if="replacement"
          class="mt-2 block font-medium text-foreground"
          data-testid="calendar-delete-main"
        >
          {{ $t("entity.calendar.main.onDelete", { calendar: replacement }) }}
        </span>
      </UiAlertDialogDescription>

      <form @submit.prevent="handleAction">
        <footer class="flex gap-2 justify-between">
          <UiButton
            type="button"
            size="sm"
            variant="outline"
            class="shrink-0"
            @click="handleClosing"
          >
            {{ $t("ui.action.back") }}
          </UiButton>

          <div class="flex min-w-0 gap-2 justify-end">
            <Transition name="fade-delay">
              <UiButton v-if="isLoading" type="button" size="sm" variant="destructive">
                {{ $t("ui.action.cancel") }}
              </UiButton>
            </Transition>

            <UiButton
              v-if="calendar"
              size="sm"
              variant="destructive"
              class="h-auto min-h-9 min-w-0 py-1.5 whitespace-normal wrap-anywhere"
              :disabled="isLoading"
            >
              <Transition name="fade">
                <PhCircleNotch v-if="isLoading" size="20" class="animate-spin" />
              </Transition>

              {{ $t("entity.deleteOne", { entity: calendar?.name }) }}
            </UiButton>
          </div>
        </footer>
      </form>
    </UiAlertDialogContent>
  </UiAlertDialog>
</template>
