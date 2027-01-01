<script lang="ts" setup>
import { PhCircleNotch } from "@phosphor-icons/vue"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

const SHOWN_MAX = 5

const props = defineProps<{ events: CalendarEvent[] }>()

const emit = defineEmits<{ deleted: []; "close-auto-focus": [event: Event] }>()

const open = defineModel<boolean>("open", { required: true })

const { t } = useI18n()
const { toast } = useToast()
const { deleteEvents } = useCalendar()
const { isDeletingEvent } = storeToRefs(useCalendar())

const deleted = shallowRef<CalendarEvent[]>([])
const hasError = ref(false)

watch(
  open,
  (isOpen) => {
    if (!isOpen) return
    deleted.value = props.events
    hasError.value = false
  },
  { immediate: true }
)

const title = computed(() =>
  t(
    "entity.calendar.events.bulk.delete.title",
    { count: deleted.value.length },
    deleted.value.length
  )
)
const shown = computed(() => deleted.value.slice(0, SHOWN_MAX))
const otherCount = computed(() => deleted.value.length - shown.value.length)
const repeatsText = computed(() => {
  const count = deleted.value.filter((event) => event.repeat).length
  if (!count) return ""
  return deleted.value.length === 1
    ? t("entity.calendar.event.deleteDialog.seriesNote")
    : t("entity.calendar.events.bulk.delete.repeats", { count }, count)
})

function setOpen(value: boolean) {
  if (!isDeletingEvent.value) open.value = value
}

async function submit() {
  if (isDeletingEvent.value) return
  hasError.value = false

  const ids = deleted.value.flatMap(({ id }) => id ?? [])
  const { error } = await tryCatch(deleteEvents(ids))
  if (error) {
    hasError.value = true
    return
  }

  toast({
    title: t("entity.calendar.events.bulk.delete.done", { count: ids.length }, ids.length),
    variant: "success",
    duration: ToastLifetime.MEDIUM
  })
  emit("deleted")
  open.value = false
}
</script>

<template>
  <UiAlertDialog :open @update:open="setOpen">
    <UiAlertDialogContent class="max-w-lg" @close-auto-focus="emit('close-auto-focus', $event)">
      <UiAlertDialogTitle>{{ title }}</UiAlertDialogTitle>
      <UiAlertDialogDescription>
        {{ t("entity.calendar.events.bulk.delete.text") }}
      </UiAlertDialogDescription>

      <div class="grid min-w-0 gap-1">
        <ul class="grid min-w-0 gap-1" data-testid="events-delete-list">
          <li v-for="event in shown" :key="event.id" class="min-w-0">
            <CalendarEventTile :event />
          </li>
        </ul>
        <p
          v-if="otherCount"
          class="text-sm text-muted-foreground"
          data-testid="events-delete-others"
        >
          {{ t("entity.calendar.events.bulk.delete.others", { count: otherCount }, otherCount) }}
        </p>
      </div>
      <p v-if="repeatsText" class="text-sm" data-testid="events-delete-repeats">
        {{ repeatsText }}
      </p>

      <FieldError v-if="hasError" role="alert" data-testid="events-delete-error">
        {{ t("entity.calendar.events.bulk.delete.error") }}
      </FieldError>
      <form
        class="flex flex-wrap justify-between gap-2"
        data-testid="events-delete-form"
        @submit.prevent="submit"
      >
        <UiButton
          type="button"
          size="sm"
          variant="outline"
          :disabled="isDeletingEvent"
          data-testid="events-delete-cancel"
          @click="setOpen(false)"
        >
          {{ t("ui.action.cancel") }}
        </UiButton>
        <UiButton
          size="sm"
          variant="destructive"
          class="gap-1.5"
          :disabled="isDeletingEvent"
          data-testid="events-delete-confirm"
        >
          <PhCircleNotch v-if="isDeletingEvent" size="18" class="animate-spin" aria-hidden="true" />
          {{ title }}
        </UiButton>
      </form>
    </UiAlertDialogContent>
  </UiAlertDialog>
</template>
