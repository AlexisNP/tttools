<script lang="ts" setup>
import { cn } from "@/lib/utils"
import {
  PhArchive,
  PhCalendarDots,
  PhDotsThreeVertical,
  PhFile,
  PhFileDashed,
  PhFileJs,
  PhFilePlus,
  PhFileZip,
  PhPencilSimple,
  PhPencilSimpleLine,
  PhTrash
} from "@phosphor-icons/vue"
import { DateTime } from "luxon"
import type { Calendar } from "@@/models/CalendarConfig"
import { ghostOpen, itemDestructive } from "@/lib/interactive"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

const props = defineProps<{
  calendar: Calendar
  gmId?: string
  showActions?: boolean
}>()

const emit = defineEmits(["on-edit", "on-delete"])

const { locale, t } = useI18n()
const { toast } = useToast()
const { exporting, exportCalendar } = useCalendarExport()

const createdAt = DateTime.fromISO(props.calendar.createdAt!).toLocaleString(
  DateTime.DATETIME_MED,
  { locale: locale.value }
)
const updatedAt = computed<string>(() =>
  props.calendar.updatedAt
    ? DateTime.fromISO(props.calendar.updatedAt).toLocaleString(DateTime.DATETIME_MED, {
        locale: locale.value
      })
    : ""
)

const user = useSupabaseUser()
const isOwner = computed(() => user.value && props.gmId && user.value.sub === props.gmId)
const calendarLink = computed(() =>
  isOwner.value ? `/my/calendars/${props.calendar.id}` : `/calendars/${props.calendar.shortId}`
)

const hasActions = computed(() => isOwner.value && props.showActions)

/**
 * The calendar in full, as a file needs it: the card's own when it was loaded with its events,
 * categories and moons (as the world page loads them), else read again
 */
async function fullCalendar(): Promise<Calendar> {
  const { calendar } = props
  if (calendar.events && calendar.categories && calendar.moons) return calendar

  const response = await $fetch<{ data: Calendar | null }>("/api/calendars/query", {
    query: { id: calendar.id, full: true }
  })
  if (!response?.data) throw new Error("The calendar could not be read in full")
  return response.data
}

/** Downloads the calendar as a file, everything in it: only its GM has this menu */
async function exportAs(format: CalendarExportFormat) {
  const { error } = await tryCatch(
    fullCalendar().then((calendar) => exportCalendar(calendar, { format, withPrivate: true }))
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
  <UiCard
    class="w-full h-full flex flex-col"
    :link="calendarLink"
    :class="cn(calendar.color ? `group card-color element-${calendar.color}` : '')"
  >
    <UiCardHeader class="gap-4">
      <UiCardTitle
        class="text-xl"
        :class="
          cn({
            'pr-10': hasActions
          })
        "
      >
        {{ calendar.name }}
      </UiCardTitle>

      <div v-if="calendar.state === 'published'" class="flex items-center gap-1 text-sm">
        <PhFile size="20" weight="fill" />
        <span>{{ $t("ui.contentState.published") }}</span>
      </div>
      <div v-if="calendar.state === 'draft'" class="flex items-center gap-1 text-sm">
        <PhFileDashed size="20" weight="fill" />
        <span>{{ $t("ui.contentState.draft") }}</span>
      </div>
      <div v-if="calendar.state === 'archived'" class="flex items-center gap-1 text-sm">
        <PhArchive size="20" weight="fill" />
        <span>{{ $t("ui.contentState.archived") }}</span>
      </div>
    </UiCardHeader>

    <UiCardContent class="grow">
      <p class="flex items-center gap-1">
        <PhCalendarDots size="24" weight="fill" />
        <span v-if="calendar.eventNb?.[0]!.count! > 1">{{
          $t("entity.calendar.hasXEvents", { count: calendar.eventNb?.[0]!.count })
        }}</span>
        <span v-else>{{
          $t("entity.calendar.hasXEvent", { count: calendar.eventNb?.[0]!.count })
        }}</span>
      </p>

      <!-- Above the card's link, always shown: phones have no hover -->
      <div v-if="hasActions" class="absolute top-4 right-4 z-20">
        <UiDropdownMenu>
          <UiDropdownMenuTrigger as-child>
            <UiButton
              size="icon"
              variant="ghost"
              class="size-8"
              :class="ghostOpen"
              :aria-label="$t('entity.calendar.actions', { name: calendar.name })"
              data-testid="calendar-card-menu"
            >
              <PhDotsThreeVertical size="22" weight="bold" />
            </UiButton>
          </UiDropdownMenuTrigger>

          <UiDropdownMenuContent align="end" :collision-padding="20">
            <UiDropdownMenuItem
              class="flex gap-[1ch] items-center"
              data-testid="calendar-card-edit"
              @select="emit('on-edit')"
            >
              <PhPencilSimple size="18" />
              {{ $t("entity.calendar.editCalendar") }}
            </UiDropdownMenuItem>

            <UiDropdownMenuSeparator />

            <UiDropdownMenuItem
              v-for="format in calendarExportFormats"
              :key="format"
              class="flex gap-[1ch] items-center"
              :disabled="!!exporting"
              :data-testid="`calendar-card-export-${format}`"
              @select="exportAs(format)"
            >
              <PhFileJs v-if="format === 'json'" size="18" weight="fill" />
              <PhFileZip v-else size="18" weight="fill" />
              {{ $t("entity.calendar.export.as", { format: `.${format}` }) }}
            </UiDropdownMenuItem>

            <UiDropdownMenuSeparator />

            <UiDropdownMenuItem
              class="flex gap-[1ch] items-center"
              :class="itemDestructive"
              data-testid="calendar-card-delete"
              @select="emit('on-delete')"
            >
              <PhTrash size="18" />
              {{ $t("entity.calendar.delete") }}
            </UiDropdownMenuItem>
          </UiDropdownMenuContent>
        </UiDropdownMenu>
      </div>
    </UiCardContent>

    <hr />

    <UiCardFooter class="border-t-0">
      <ul class="grid gap-1 text-sm">
        <li class="flex gap-1 items-center">
          <PhFilePlus size="18" />
          <span>{{ $t("common.createdAt", { createdAt }) }}</span>
        </li>
        <li v-if="updatedAt" class="flex gap-1 items-center">
          <PhPencilSimpleLine size="18" />
          <span>{{ $t("common.updatedAt", { updatedAt }) }}</span>
        </li>
      </ul>
    </UiCardFooter>
  </UiCard>
</template>
