<script lang="ts" setup>
import {
  PhCircleNotch,
  PhDownloadSimple,
  PhEye,
  PhFileJs,
  PhFileZip,
  PhFlag,
  PhPencilSimple
} from "@phosphor-icons/vue"
import {
  characterDatesChoices,
  type CalendarViewType,
  type CharacterDatesChoice
} from "@/stores/CalendarStore"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

/**
 * The calendar page's options, behind the gear, in tabs: how the calendar is shown, and for its
 * GM, saving it to a file. The GM can also edit the calendar from here on phones, where its button
 * has no room. Changes apply at once; the dialog stays open until closed.
 */
defineProps<{
  modalState?: boolean
}>()

const emit = defineEmits<{
  "on-close": []
}>()

const { t } = useI18n()
const { toast } = useToast()
const { isMd } = useScreen()

const calendarStore = useCalendar()
const {
  viewTypeOptions,
  getViewTypeTitle,
  setViewType,
  toggleEditCalendar,
  setHideMoons,
  setCharacterDatesChoice,
  setShowEventAges,
  setGuestPreview
} = calendarStore
const {
  currentConfig,
  activeCalendar,
  isReadOnly,
  moons,
  hideMoons,
  hasCharacterDates,
  characterDatesChoice,
  hasCharacterAges,
  showEventAges,
  isGuestPreview,
  brokenEvents
} = storeToRefs(calendarStore)

const { exporting, exportCalendar } = useCalendarExport()

const activeTab = ref<"display" | "export">("display")

/** The view shown, as the toggle group sets it (it can be emptied: the view then stays) */
const viewType = computed({
  get: () => currentConfig.value.viewType,
  set: (value: CalendarViewType | undefined) => value && setViewType(value)
})

const moonsHidden = computed({
  get: () => hideMoons.value,
  set: (hide: boolean) => setHideMoons(hide)
})

const characterDates = computed({
  get: () => characterDatesChoice.value,
  set: (value: CharacterDatesChoice | undefined) => value && setCharacterDatesChoice(value)
})

const eventAges = computed({
  get: () => showEventAges.value,
  set: (show: boolean) => setShowEventAges(show)
})
const guestPreview = computed({
  get: () => isGuestPreview.value,
  set: (on: boolean) => setGuestPreview(on)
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
    <UiDialogContent class="max-w-4xl content-start" @close-auto-focus="(e) => e.preventDefault()">
      <UiDialogHeader class="pr-6">
        <UiDialogTitle class="text-2xl">
          {{ $t("entity.calendar.seeOptions") }}
        </UiDialogTitle>
        <UiDialogDescription>
          {{ activeCalendar?.name }}
        </UiDialogDescription>
      </UiDialogHeader>

      <!-- Below md, the calendar is edited from here: the menu has no room for its button -->
      <UiButton
        v-if="!isReadOnly && !isMd"
        variant="secondary"
        class="justify-self-start gap-2"
        data-testid="options-edit-calendar"
        @click="editCalendar"
      >
        <PhPencilSimple size="18" />
        {{ $t("entity.calendar.editCalendar") }}
      </UiButton>

      <UiTabs v-model:model-value="activeTab">
        <!-- Visitors only have the display options: no tabs to choose from -->
        <UiTabsList v-if="!isReadOnly" class="grid w-full h-auto grid-cols-2 gap-1 mb-4">
          <UiTabsTrigger value="display" class="font-bold" data-testid="options-tab-display">
            <div class="flex items-center gap-1">
              <PhEye size="18" weight="fill" />
              {{ $t("entity.calendar.optionsDialog.display") }}
            </div>
          </UiTabsTrigger>
          <UiTabsTrigger value="export" class="font-bold" data-testid="options-tab-export">
            <div class="flex items-center gap-1">
              <PhDownloadSimple size="18" weight="bold" />
              {{ $t("entity.calendar.optionsDialog.export") }}
            </div>
          </UiTabsTrigger>
        </UiTabsList>

        <UiTabsContent value="display" class="grid gap-5" data-testid="options-display">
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

          <div v-if="hasCharacterDates" class="grid gap-2">
            <div class="grid gap-1">
              <UiLabel id="options-character-dates-label" class="font-normal">
                {{ $t("entity.calendar.optionsDialog.characterDates.title") }}
              </UiLabel>
              <p id="options-character-dates-hint" class="text-xs text-muted-foreground">
                {{ $t("entity.calendar.optionsDialog.characterDates.hint") }}
              </p>
            </div>
            <UiToggleGroup
              v-model="characterDates"
              type="single"
              variant="outline"
              class="flex-wrap justify-start"
              aria-labelledby="options-character-dates-label"
              aria-describedby="options-character-dates-hint"
            >
              <UiToggleGroupItem
                v-for="choice in characterDatesChoices"
                :key="choice"
                :value="choice"
                class="px-2.5 sm:px-4"
                :data-testid="`options-character-dates-${choice}`"
              >
                {{ $t(`entity.calendar.optionsDialog.characterDates.${choice}`) }}
              </UiToggleGroupItem>
            </UiToggleGroup>
          </div>

          <div v-if="hasCharacterAges" class="flex items-center gap-3">
            <UiSwitch
              id="options-event-ages"
              v-model="eventAges"
              data-testid="options-event-ages"
            />
            <UiLabel for="options-event-ages" class="font-normal">
              {{ $t("entity.calendar.optionsDialog.eventAges") }}
              <span class="block text-xs text-muted-foreground">
                {{ $t("entity.calendar.optionsDialog.eventAgesHint") }}
              </span>
            </UiLabel>
          </div>

          <div v-if="moons.length" class="flex items-center gap-3">
            <UiSwitch
              id="options-hide-moons"
              v-model="moonsHidden"
              data-testid="options-hide-moons"
            />
            <UiLabel for="options-hide-moons" class="font-normal">
              {{ $t("entity.calendar.optionsDialog.hideMoons") }}
              <span class="block text-xs text-muted-foreground">
                {{ $t("entity.calendar.optionsDialog.hideMoonsHint") }}
              </span>
            </UiLabel>
          </div>

          <div v-if="!isReadOnly" class="flex items-center gap-3">
            <UiSwitch
              id="options-guest-preview"
              v-model="guestPreview"
              data-testid="options-guest-preview"
            />
            <UiLabel for="options-guest-preview" class="font-normal">
              {{ $t("entity.calendar.optionsDialog.guestPreview") }}
              <span class="block text-xs text-muted-foreground">
                {{ $t("entity.calendar.optionsDialog.guestPreviewHint") }}
              </span>
            </UiLabel>
          </div>
        </UiTabsContent>

        <UiTabsContent
          v-if="!isReadOnly"
          value="export"
          class="grid gap-4"
          data-testid="options-export"
        >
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

          <!-- The import would refuse their dates (see toCalendarExport) -->
          <p
            v-if="brokenEvents.length"
            class="text-sm text-muted-foreground"
            data-testid="options-export-broken"
          >
            {{
              $t(
                "entity.calendar.export.brokenLeftOut",
                { count: brokenEvents.length },
                brokenEvents.length
              )
            }}
          </p>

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
        </UiTabsContent>
      </UiTabs>

      <ModerationExploreStatus />

      <section
        v-if="isReadOnly && activeCalendar?.gmId"
        class="grid gap-3 border-t border-border pt-4"
        aria-labelledby="options-author-label"
        data-testid="options-author"
      >
        <h3 id="options-author-label" class="text-sm font-medium">
          {{ $t("report.entry.authorTitle") }}
        </h3>
        <i18n-t keypath="report.entry.authorText" tag="p" scope="global" class="text-sm">
          <template #calendar>{{ activeCalendar.name }}</template>
          <template #author>
            <AuthorLink :id="activeCalendar.gmId" :name="activeCalendar.authorName" />
          </template>
        </i18n-t>
      </section>

      <section
        v-if="isReadOnly && activeCalendar"
        class="grid gap-3 border-t border-border pt-4"
        aria-labelledby="options-report-label"
        data-testid="options-report"
      >
        <h3 id="options-report-label" class="text-sm font-medium">
          {{ $t("report.entry.title") }}
        </h3>
        <div class="flex flex-wrap gap-2">
          <ModerationReportButton
            variant="outline"
            class="gap-2"
            :item="{ target: 'calendar', targetId: activeCalendar.id, name: activeCalendar.name }"
            @open="emit('on-close')"
          >
            <PhFlag size="18" aria-hidden="true" />
            {{ $t("report.entry.calendar") }}
          </ModerationReportButton>
          <ModerationReportButton
            v-if="activeCalendar.worldId"
            variant="outline"
            class="gap-2"
            :item="{
              target: 'world',
              targetId: activeCalendar.worldId,
              name: activeCalendar.worldName ?? ''
            }"
            @open="emit('on-close')"
          >
            <PhFlag size="18" aria-hidden="true" />
            {{ $t("report.entry.world") }}
          </ModerationReportButton>
          <ModerationReportButton
            v-if="activeCalendar.gmId"
            variant="outline"
            class="gap-2"
            :item="{
              target: 'account',
              accountId: activeCalendar.gmId,
              name: activeCalendar.authorName || $t('profile.unnamedTitle')
            }"
            @open="emit('on-close')"
          >
            <PhFlag size="18" aria-hidden="true" />
            {{ $t("report.entry.author") }}
          </ModerationReportButton>
        </div>
      </section>
    </UiDialogContent>
  </UiDialog>
</template>
