<script lang="ts" setup>
import {
  PhCircleNotch,
  PhFileJs,
  PhFilePlus,
  PhFileZip,
  PhMagnifyingGlass,
  PhUploadSimple
} from "@phosphor-icons/vue"
import type { World } from "@@/models/World"
import { calendarTemplates, type CalendarTemplate } from "#shared/utils/calendar/templates"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"
import { cn } from "@/lib/utils"
import { clickable, disabledState, focusRing } from "@/lib/interactive"

/**
 * The first step of a new calendar: a blank one (the creation form takes over), a calendar file
 * (exported from this app, imported at once and opened), or one of the templates, created at
 * once and opened. A search narrows the templates down.
 */
const props = defineProps<{
  world: World
  modalState?: boolean
}>()

const emit = defineEmits<{
  "on-close": []
  /** The GM wants a blank calendar: the creation form is next */
  "on-blank": []
}>()

const { t } = useI18n()
const { toast } = useToast()
const { tellIfBanned } = useAccountBan()
const { creatingTemplate, templateLocale, createFromTemplate } = useCalendarTemplates()
const { importing, importCalendar } = useCalendarImport()

/** Whether a calendar is on its way, from a template or a file: it opens once created */
const isBusy = computed(() => !!creatingTemplate.value || importing.value)

const query = ref("")
const shownTemplates = computed(() => matchingTemplates(calendarTemplates, query.value))

/** Each template's facts in the user's language, worked out once per language */
const facts = computed(
  () =>
    new Map(
      calendarTemplates.map((template) => [
        template.id,
        templateFacts(template, templateLocale.value)
      ])
    )
)

/** "12 months · 7-day weeks · 1 moon", or the template's own summary */
function summary(template: CalendarTemplate): string {
  if (template.summary) return template.summary[templateLocale.value]

  const { months, weekLength, moons } = facts.value.get(template.id)!
  return [
    t("entity.calendar.templatesDialog.months", { count: months }, months),
    weekLength
      ? t("entity.calendar.templatesDialog.weeks", { count: weekLength })
      : t("entity.calendar.templatesDialog.noWeeks"),
    t("entity.calendar.templatesDialog.moons", { count: moons }, moons)
  ].join(" · ")
}

const tileClass = cn(
  "relative flex h-full w-full flex-col items-start gap-1 rounded-lg border bg-card p-4 text-left transition-colors hover:border-primary",
  clickable,
  focusRing,
  disabledState
)

async function chooseTemplate(template: CalendarTemplate) {
  if (!props.world.id) return

  const { error } = await tryCatch(createFromTemplate(template, props.world.id))
  if (error && !tellIfBanned(error)) {
    toast({
      title: t(
        isLimitReached(error)
          ? "entity.calendar.createDialog.full"
          : "entity.calendar.templatesDialog.createError"
      ),
      variant: "destructive",
      duration: ToastLifetime.MEDIUM
    })
  }
}

const fileInput = useTemplateRef<HTMLInputElement>("fileInput")
/** Whether a file is dragged over the import tile */
const isDraggingFile = ref(false)

/** Imports the file picked or dropped; the import says how it went, in a toast */
async function importFile(file: File | null | undefined) {
  isDraggingFile.value = false
  if (!file || !props.world.id || isBusy.value) return
  await importCalendar(file, props.world.id)
}

function onFilePicked() {
  const file = fileInput.value?.files?.[0]
  // Emptied, so that the same file can be picked again after a failed import
  if (fileInput.value) fileInput.value.value = ""
  importFile(file)
}

function onFileDropped(event: DragEvent) {
  importFile(event.dataTransfer?.files[0])
}

function chooseBlank() {
  emit("on-blank")
  resetSoon()
}

/** Closes the dialog, unless a calendar is on its way: it opens once created */
function handleClose() {
  if (isBusy.value) return
  emit("on-close")
  resetSoon()
}

/** The search starts empty next time, once the dialog has faded out */
function resetSoon() {
  setTimeout(() => (query.value = ""), 100)
}

/** Keeps the dialog open while a calendar is being created */
function holdWhileCreating(event: Event) {
  if (isBusy.value) event.preventDefault()
}
</script>

<template>
  <UiDialog :open="modalState" @update:open="(open) => !open && handleClose()">
    <!-- Held near the top rather than centred: it would jump as the search narrows the list -->
    <UiDialogContent
      class="max-w-5xl content-start top-[5dvh] md:top-[10dvh] translate-y-0"
      @escape-key-down="holdWhileCreating"
      @pointer-down-outside="holdWhileCreating"
      @interact-outside="holdWhileCreating"
      @close-auto-focus="(e) => e.preventDefault()"
    >
      <UiDialogHeader class="pr-6">
        <UiDialogTitle class="text-2xl">
          <strong class="font-bold">{{ world.name }}</strong>
          <span class="opacity-30"> · </span>
          {{ $t("entity.calendar.templatesDialog.title") }}
        </UiDialogTitle>
        <UiDialogDescription>
          {{ $t("entity.calendar.templatesDialog.description") }}
        </UiDialogDescription>
      </UiDialogHeader>

      <div class="relative">
        <PhMagnifyingGlass
          size="18"
          class="absolute left-3 top-1/2 -translate-y-1/2 opacity-50 pointer-events-none"
          aria-hidden="true"
        />
        <UiInput
          v-model="query"
          type="search"
          class="pl-9"
          :placeholder="$t('entity.calendar.templatesDialog.search')"
          :aria-label="$t('entity.calendar.templatesDialog.search')"
          data-testid="template-search"
        />
      </div>

      <ul class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2" :aria-busy="isBusy">
        <li>
          <button
            type="button"
            :class="cn(tileClass, 'border-dashed')"
            :disabled="isBusy"
            data-testid="template-blank"
            @click="chooseBlank"
          >
            <span class="flex items-center gap-2 font-bold">
              <PhFilePlus size="20" weight="fill" aria-hidden="true" />
              {{ $t("entity.calendar.templatesDialog.blank") }}
            </span>
            <span class="text-sm text-muted-foreground">
              {{ $t("entity.calendar.templatesDialog.blankDescription") }}
            </span>
          </button>
        </li>

        <li class="lg:col-span-2">
          <!-- Picks a file through the hidden input, or takes one dropped on it -->
          <button
            type="button"
            :class="cn(tileClass, 'border-dashed', { 'border-primary bg-accent': isDraggingFile })"
            :disabled="isBusy"
            data-testid="template-import"
            @click="fileInput?.click()"
            @dragover.prevent="isDraggingFile = !isBusy"
            @dragleave="isDraggingFile = false"
            @drop.prevent="onFileDropped"
          >
            <span class="flex items-center gap-2 font-bold pr-6">
              <PhUploadSimple size="20" weight="bold" aria-hidden="true" />
              {{ $t("entity.calendar.templatesDialog.importFile") }}
            </span>
            <span class="text-sm text-muted-foreground">
              {{ $t("entity.calendar.templatesDialog.importDescription") }}
            </span>
            <span class="flex flex-wrap gap-3 text-sm font-semibold">
              <span class="flex items-center gap-1">
                <PhFileJs size="18" weight="fill" aria-hidden="true" />.json
              </span>
              <span class="flex items-center gap-1">
                <PhFileZip size="18" weight="fill" aria-hidden="true" />.zip
              </span>
            </span>

            <PhCircleNotch
              v-if="importing"
              size="20"
              class="absolute top-4 right-4 animate-spin opacity-70"
              data-testid="template-importing"
              aria-hidden="true"
            />
            <span v-if="importing" class="sr-only">
              {{ $t("entity.calendar.templatesDialog.importing") }}
            </span>
          </button>
          <input
            ref="fileInput"
            type="file"
            accept=".json,.zip,application/json,application/zip"
            class="hidden"
            data-testid="template-import-input"
            @change="onFilePicked"
          />
        </li>

        <li class="sm:col-span-2 lg:col-span-3">
          <hr class="my-2.5" />
        </li>

        <li v-for="template in shownTemplates" :key="template.id">
          <button
            type="button"
            :class="tileClass"
            :disabled="isBusy"
            :data-template="template.id"
            data-testid="template-tile"
            @click="chooseTemplate(template)"
          >
            <span class="flex items-center gap-2 font-bold pr-6">
              <span
                class="size-3 shrink-0 rounded-full border border-(--fg-color) bg-(--bg-color)"
                :class="`element-${facts.get(template.id)!.color}`"
                aria-hidden="true"
              />
              {{ template.name[templateLocale] }}
            </span>
            <span class="text-xs uppercase tracking-wide text-muted-foreground">
              {{ template.setting[templateLocale] }}
            </span>
            <span class="text-sm" data-testid="template-summary">{{ summary(template) }}</span>

            <PhCircleNotch
              v-if="creatingTemplate === template.id"
              size="20"
              class="absolute top-4 right-4 animate-spin opacity-70"
              data-testid="template-creating"
              aria-hidden="true"
            />
            <span v-if="creatingTemplate === template.id" class="sr-only">
              {{ $t("entity.calendar.templatesDialog.creating") }}
            </span>
          </button>
        </li>
      </ul>

      <p
        v-if="!shownTemplates.length"
        class="text-sm text-muted-foreground"
        data-testid="templates-empty"
      >
        {{ $t("entity.calendar.templatesDialog.empty", { query: query.trim() }) }}
      </p>
    </UiDialogContent>
  </UiDialog>
</template>
