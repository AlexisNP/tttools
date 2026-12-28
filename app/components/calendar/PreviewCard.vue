<script lang="ts" setup>
import { cn } from "@/lib/utils"
import {
  PhCalendarStar,
  PhDotsThreeVertical,
  PhFileJs,
  PhFileZip,
  PhPencilSimple,
  PhTrash
} from "@phosphor-icons/vue"
import type { Calendar } from "@@/models/CalendarConfig"
import type { ProfileCalendar } from "@@/models/Profile"
import type { WorldScene } from "@@/models/World"
import { ghostOpen, itemDestructive } from "@/lib/interactive"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"

const props = defineProps<{
  calendar: ProfileCalendar & Partial<Calendar>
  gmId?: string
  author?: { id: string; name?: string | null }
  showActions?: boolean
  isMain?: boolean
  canBeMain?: boolean
  scene?: WorldScene
}>()

const emit = defineEmits(["on-edit", "on-make-main", "on-delete"])

const { locale, t } = useI18n()
const { toast } = useToast()
const { exporting, exportCalendar } = useCalendarExport()

const createdAt = computed(() => formatDateTime(props.calendar.createdAt, locale.value))
const updatedAt = computed(() => formatDateTime(props.calendar.updatedAt, locale.value))
const contentStates = ["published", "draft", "archived"]

/** Its state and its number of events, as one phrase */
const meta = computed(() => {
  const count = props.calendar.eventNb?.[0]?.count ?? 0
  return [
    props.calendar.state && contentStates.includes(props.calendar.state)
      ? t(`ui.contentState.${props.calendar.state}`)
      : "",
    t(count > 1 ? "entity.calendar.hasXEvents" : "entity.calendar.hasXEvent", { count })
  ]
    .filter(Boolean)
    .join(", ")
})

const user = useSupabaseUser()
const isOwner = computed(() => user.value && props.gmId && user.value.sub === props.gmId)
const calendarLink = computed(() =>
  isOwner.value ? `/my/calendars/${props.calendar.id}` : `/calendars/${props.calendar.shortId}`
)

const hasActions = computed(() => isOwner.value && props.showActions)

/** Downloads the calendar as a file, everything in it: only its GM has this menu */
async function exportAs(format: CalendarExportFormat) {
  const { error } = await tryCatch(exportCalendar(props.calendar, { format, withPrivate: true }))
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
    class="grain w-full h-full flex flex-col"
    :link="calendarLink"
    :label="calendar.name"
    :class="cn(calendar.color ? `card-color element-${calendar.color}` : '')"
  >
    <UiCardHeader class="grow gap-1">
      <UiCardTitle :class="cn({ 'pr-10': hasActions })">
        {{ calendar.name }}
      </UiCardTitle>
      <UiBadge
        v-if="isMain"
        variant="outline"
        class="mt-1 mb-0.5 w-fit border-current text-inherit"
        data-testid="calendar-card-main"
      >
        {{ $t("entity.calendar.main.badge") }}
      </UiBadge>
      <i18n-t
        v-if="author"
        keypath="profile.by"
        tag="p"
        scope="global"
        class="text-sm"
        data-testid="calendar-card-author"
      >
        <template #author>
          <AuthorLink :id="author.id" :name="author.name" class="relative z-20" />
        </template>
      </i18n-t>
      <p class="text-caption text-muted-foreground" data-testid="calendar-card-meta">
        {{ meta }}
      </p>
    </UiCardHeader>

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

          <UiDropdownMenuItem
            v-if="canBeMain"
            class="flex gap-[1ch] items-center"
            data-testid="calendar-card-make-main"
            @select="emit('on-make-main')"
          >
            <PhCalendarStar size="18" />
            {{ $t("entity.calendar.main.make") }}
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

    <UiCardFooter class="border-inherit text-caption text-muted-foreground">
      <p>
        {{ $t("common.createdAt", { createdAt }) }}
        <template v-if="updatedAt">
          <br />
          {{ $t("common.updatedAt", { updatedAt }) }}
        </template>
      </p>
    </UiCardFooter>

    <SceneFoot v-if="scene" :scene class="rounded-b-[calc(var(--radius)-1px)]" />
  </UiCard>
</template>
