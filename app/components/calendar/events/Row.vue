<script lang="ts" setup>
import {
  PhAlarm,
  PhEyeClosed,
  PhMapPinArea,
  PhPencilSimple,
  PhRepeat,
  PhTag,
  PhTrash
} from "@phosphor-icons/vue"
import { accordionRowTrigger } from "@/lib/interactive"
import { cn } from "@/lib/utils"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import { isPrivateEvent } from "@@/models/Category"

const { event, showCategory = false } = defineProps<{
  event: CalendarEvent
  showCategory?: boolean
}>()

const emit = defineEmits<{ edit: []; delete: [] }>()

const { t } = useI18n()
const { formatBareDate, getFormattedDateTitle } = useCalendar()
const { describeRule } = useRepeatText()

const snippet = computed(() => descriptionText(event.description))
const categoryNames = computed(() =>
  [showCategory ? event.category : null, ...(event.secondaryCategories ?? [])]
    .flatMap((category) => (category ? [capitalize(category.name)] : []))
    .join(", ")
)
const dates = computed(() => {
  const startDate = getFormattedDateTitle(event.startDate, true)
  if (event.endDate) {
    const endDate = getFormattedDateTitle(event.endDate, true)
    return t("entity.calendar.date.fromTo", { startDate, endDate })
  }
  const isBare = !event.repeat && !event.location && !categoryNames.value && !snippet.value
  return isBare ? startDate : null
})
const hasFacts = computed(
  () => !!(dates.value || event.repeat || event.location || categoryNames.value)
)
</script>

<template>
  <UiAccordionItem :value="String(event.id)" class="p-1 md:px-2 md:py-1.5" data-testid="event-row">
    <UiAccordionHeader class="gap-1">
      <UiAccordionTrigger
        :class="
          cn(
            accordionRowTrigger,
            'max-md:min-h-11 max-md:items-start max-md:py-1.5 max-md:[&>svg]:mt-1'
          )
        "
        data-testid="event-row-toggle"
      >
        <span
          v-if="showCategory"
          class="bgc -mr-2 shrink-0 max-md:mt-1.5"
          :class="`element-${event.category?.color ?? 'none'}`"
          aria-hidden="true"
        />
        <span class="grid min-w-0 flex-1 md:contents">
          <span
            class="font-medium wrap-anywhere md:group-data-[state=closed]:max-w-[60%] md:min-w-0 md:group-data-[state=closed]:truncate md:group-data-[state=open]:flex-1"
          >
            {{ event.title }}
          </span>
          <span
            class="min-w-0 flex-1 truncate text-sm text-muted-foreground group-data-[state=open]:hidden max-md:hidden"
            data-testid="event-row-snippet"
          >
            {{ snippet }}
          </span>
          <span
            class="text-sm text-muted-foreground md:order-1 md:min-w-36 md:shrink-0 md:text-right"
            data-testid="event-row-date"
          >
            {{ formatBareDate(event.startDate) }}
          </span>
        </span>
        <PhEyeClosed
          v-if="isPrivateEvent(event)"
          size="18"
          class="shrink-0 text-muted-foreground"
          role="img"
          :aria-label="t('entity.calendar.event.isHidden')"
          data-testid="event-row-hidden"
        />
      </UiAccordionTrigger>

      <UiButton
        variant="ghost"
        size="icon-sm"
        class="shrink-0 max-md:hidden"
        :aria-label="t('entity.editOne', { entity: event.title })"
        data-testid="event-row-edit"
        @click="emit('edit')"
      >
        <PhPencilSimple size="18" aria-hidden="true" />
      </UiButton>
      <UiButton
        variant="ghost"
        size="icon-sm"
        class="shrink-0 max-md:hidden"
        :aria-label="t('entity.deleteOne', { entity: event.title })"
        data-testid="event-row-delete"
        @click="emit('delete')"
      >
        <PhTrash size="18" aria-hidden="true" />
      </UiButton>
    </UiAccordionHeader>

    <UiAccordionContent
      class="grid gap-2 pt-1 pr-2 pb-2 pl-8.5 text-sm md:pr-21"
      data-testid="event-row-details"
    >
      <ul v-if="hasFacts" class="flex flex-wrap gap-x-5 gap-y-1 max-md:flex-col">
        <li v-if="dates" class="flex items-start gap-1.5">
          <PhAlarm size="16" class="mt-0.5 shrink-0" aria-hidden="true" />
          {{ dates }}
        </li>
        <li v-if="event.repeat" class="flex items-start gap-1.5">
          <PhRepeat size="16" class="mt-0.5 shrink-0" aria-hidden="true" />
          {{ describeRule(event.repeat) }}
        </li>
        <li v-if="event.location" class="flex items-start gap-1.5">
          <PhMapPinArea size="16" class="mt-0.5 shrink-0" aria-hidden="true" />
          <span class="min-w-0 wrap-anywhere">{{ event.location }}</span>
        </li>
        <li v-if="categoryNames" class="flex items-start gap-1.5">
          <PhTag size="16" class="mt-0.5 shrink-0" aria-hidden="true" />
          <span class="min-w-0 wrap-anywhere">{{ categoryNames }}</span>
        </li>
      </ul>
      <RichText
        v-if="snippet"
        class="content max-w-prose wrap-anywhere"
        :html="event.description"
      />
      <div class="flex flex-wrap gap-2 md:hidden">
        <UiButton variant="outline" class="gap-1.5" @click="emit('edit')">
          <PhPencilSimple size="16" aria-hidden="true" />
          {{ t("ui.action.edit") }}
        </UiButton>
        <UiButton variant="destructive" class="gap-1.5" @click="emit('delete')">
          <PhTrash size="16" aria-hidden="true" />
          {{ t("ui.action.delete") }}
        </UiButton>
      </div>
    </UiAccordionContent>
  </UiAccordionItem>
</template>
