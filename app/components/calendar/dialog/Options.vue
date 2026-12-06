<script lang="ts" setup>
import { breakpointsTailwind } from "@vueuse/core"
import { PhCircleNotch, PhFileJs, PhFileZip, PhPencilSimple } from "@phosphor-icons/vue"
import type { CalendarViewType } from "@/stores/CalendarStore"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

/**
 * The calendar page's options, behind the gear: how the calendar is shown, and for its GM,
 * editing it (on phones, where the edit button has no room) and saving it to a file.
 * Changes apply at once; the dialog stays open until closed.
 */
defineProps<{
  modalState?: boolean
}>()

const emit = defineEmits<{
  "on-close": []
}>()

const { t } = useI18n()
const { toast } = useToast()
const breakpoints = useBreakpoints(breakpointsTailwind)

const calendarStore = useCalendar()
const { currentConfig, viewTypeOptions, getViewTypeTitle, setViewType, toggleEditCalendar } =
  calendarStore
const { activeCalendar, isReadOnly } = storeToRefs(calendarStore)

const { exporting, exportCalendar } = useCalendarExport()

/** The view shown, as the toggle group sets it (it can be emptied: the view then stays) */
const viewType = computed({
  get: () => currentConfig.viewType,
  set: (value: CalendarViewType | undefined) => value && setViewType(value)
})

/** Whether the file leaves private content out: a copy for the players */
const withoutPrivate = ref(false)

/** Edits the calendar, in place of this dialog */
function editCalendar() {
  emit("on-close")
  toggleEditCalendar(true)
}

/**
 * Downloads the calendar as a file, read again first: events added or changed since the page
 * loaded are only in the store
 */
async function exportAs(format: CalendarExportFormat) {
  const id = activeCalendar.value?.id
  if (!id) return

  const { error } = await tryCatch(
    exportCalendar(id, { format, withPrivate: !withoutPrivate.value })
  )
  if (error) {
    toast({
      title: t("entity.calendar.export.error"),
      variant: "destructive",
      duration: ToastLifetime.MEDIUM
    })
  }
}
</script>

<template>
  <UiDialog :open="modalState" @update:open="(open) => !open && emit('on-close')">
    <UiDialogContent class="max-w-lg content-start" @close-auto-focus="(e) => e.preventDefault()">
      <UiDialogHeader class="pr-6">
        <UiDialogTitle class="text-2xl">
          {{ $t("entity.calendar.seeOptions") }}
        </UiDialogTitle>
        <UiDialogDescription>
          {{ activeCalendar?.name }}
        </UiDialogDescription>
      </UiDialogHeader>

      <section class="grid gap-3" data-testid="options-display">
        <h3 class="font-bold">{{ $t("entity.calendar.optionsDialog.display") }}</h3>

        <div class="grid gap-2">
          <UiLabel id="options-view-label" class="font-normal">
            {{ $t("entity.calendar.optionsDialog.viewType") }}
          </UiLabel>
          <UiToggleGroup
            v-model="viewType"
            type="single"
            variant="outline"
            class="justify-start"
            aria-labelledby="options-view-label"
          >
            <UiToggleGroupItem
              v-for="option in viewTypeOptions"
              :key="option"
              :value="option"
              class="px-4"
              :data-testid="`options-view-${option}`"
            >
              {{ getViewTypeTitle(option) }}
            </UiToggleGroupItem>
          </UiToggleGroup>
        </div>
      </section>

      <!-- Below md, the calendar is edited from here: the menu has no room for its button -->
      <UiButton
        v-if="!isReadOnly && !breakpoints.md.value"
        variant="secondary"
        class="justify-self-start gap-2"
        data-testid="options-edit-calendar"
        @click="editCalendar"
      >
        <PhPencilSimple size="18" />
        {{ $t("entity.calendar.editCalendar") }}
      </UiButton>

      <section v-if="!isReadOnly" class="grid gap-3 border-t pt-4" data-testid="options-export">
        <h3 class="font-bold">{{ $t("entity.calendar.optionsDialog.export") }}</h3>
        <p class="text-sm text-muted-foreground">
          {{ $t("entity.calendar.optionsDialog.exportDescription") }}
        </p>

        <div class="flex items-center gap-3">
          <UiSwitch
            id="options-export-without-private"
            v-model="withoutPrivate"
            data-testid="options-export-without-private"
          />
          <UiLabel for="options-export-without-private" class="font-normal">
            {{ $t("entity.calendar.optionsDialog.withoutPrivate") }}
            <span class="block text-xs text-muted-foreground">
              {{ $t("entity.calendar.optionsDialog.withoutPrivateHint") }}
            </span>
          </UiLabel>
        </div>

        <div class="flex flex-wrap gap-2">
          <UiButton
            v-for="format in calendarExportFormats"
            :key="format"
            variant="outline"
            class="gap-2"
            :disabled="!!exporting"
            :data-testid="`options-export-${format}`"
            @click="exportAs(format)"
          >
            <PhCircleNotch
              v-if="exporting === format"
              size="18"
              class="animate-spin"
              aria-hidden="true"
            />
            <PhFileJs v-else-if="format === 'json'" size="18" weight="fill" aria-hidden="true" />
            <PhFileZip v-else size="18" weight="fill" aria-hidden="true" />
            {{ $t("entity.calendar.export.as", { format: `.${format}` }) }}
          </UiButton>
        </div>
      </section>
    </UiDialogContent>
  </UiDialog>
</template>
