<script lang="ts" setup>
import { PhCircleNotch } from "@phosphor-icons/vue"
import { EVENT_LOCATION_MAX, type CalendarEvent } from "@@/models/CalendarEvent"
import { sortCategories } from "@@/models/Category"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"
import {
  isValidFormEventChanges,
  toEventChanges,
  toFormEventChanges,
  type FormEventChanges
} from "~/utils/events/eventChangesForm"

const props = defineProps<{ events: CalendarEvent[] }>()

const emit = defineEmits<{ saved: []; "close-auto-focus": [event: Event] }>()

const open = defineModel<boolean>("open", { required: true })

const { t } = useI18n()
const { toast } = useToast()
const { tellIfBanned } = useAccountBan()
const { updateEvents } = useCalendar()
const { categories, isUpdatingEvent } = storeToRefs(useCalendar())

const visibilities = computed(() => [
  { value: "keep" as const, label: t("entity.calendar.events.bulk.keep") },
  { value: "public" as const, label: t("entity.calendar.event.isPublic") },
  { value: "hidden" as const, label: t("entity.calendar.event.isHidden") }
])
const places = computed(() => [
  { value: "keep" as const, label: t("entity.calendar.events.bulk.keep") },
  { value: "change" as const, label: t("entity.calendar.events.bulk.change") },
  { value: "remove" as const, label: t("entity.calendar.events.bulk.remove") }
])

const edited = shallowRef<CalendarEvent[]>([])
const form = ref<FormEventChanges>(toFormEventChanges())

watch(
  open,
  (isOpen) => {
    if (!isOpen) return
    edited.value = props.events
    form.value = toFormEventChanges()
  },
  { immediate: true }
)

const sortedCategories = computed(() => sortCategories(categories.value))
const newCategory = computed(() =>
  categories.value.find(({ id }) => String(id) === form.value.category)
)

const placedCount = computed(() => edited.value.filter((event) => event.location).length)
const stayingHiddenCount = computed(() => {
  if (form.value.visibility !== "public") return 0
  if (form.value.category === "keep") {
    return edited.value.filter((event) => event.category?.hidden).length
  }
  return newCategory.value?.hidden ? edited.value.length : 0
})

function setOpen(value: boolean) {
  if (!isUpdatingEvent.value) open.value = value
}

async function save() {
  if (isUpdatingEvent.value || !isValidFormEventChanges(form.value)) return

  const ids = edited.value.flatMap(({ id }) => (id === undefined ? [] : [id]))
  const { error } = await tryCatch(updateEvents(ids, toEventChanges(form.value)))

  if (error) {
    if (tellIfBanned(error)) return
    toast({
      title: t("entity.calendar.events.bulk.error"),
      variant: "destructive",
      duration: ToastLifetime.LONG
    })
    return
  }

  toast({
    title: t("entity.calendar.events.bulk.done", { count: ids.length }, ids.length),
    variant: "success",
    duration: ToastLifetime.MEDIUM
  })
  emit("saved")
  open.value = false
}
</script>

<template>
  <UiDialog :open @update:open="setOpen">
    <UiDialogContent
      class="max-w-140 max-md:inset-0 max-md:max-h-full max-md:w-full max-md:max-w-full max-md:translate-0 max-md:content-start max-md:rounded-none"
      @close-auto-focus="emit('close-auto-focus', $event)"
    >
      <UiDialogHeader class="pr-6 text-left">
        <UiDialogTitle>
          {{ t("entity.calendar.events.bulk.title", { count: edited.length }, edited.length) }}
        </UiDialogTitle>
        <UiDialogDescription>{{ t("entity.calendar.events.bulk.hint") }}</UiDialogDescription>
      </UiDialogHeader>

      <form class="grid min-w-0 gap-5" data-testid="events-bulk-form" @submit.prevent="save">
        <div class="grid gap-2">
          <UiLabel for="bulk-category">{{ t("entity.category.nameSingular") }}</UiLabel>
          <UiSelect v-model="form.category">
            <UiSelectTrigger id="bulk-category" class="min-w-0" data-testid="bulk-category">
              <UiSelectValue as-child>
                <span
                  v-if="newCategory"
                  class="bgc min-w-0 before:shrink-0"
                  :class="`element-${newCategory.color ?? 'none'}`"
                >
                  <span class="truncate">{{ capitalize(newCategory.name) }}</span>
                </span>
                <span v-else class="truncate">
                  {{
                    form.category === "none"
                      ? t("entity.calendar.events.noCategory")
                      : t("entity.calendar.events.bulk.keep")
                  }}
                </span>
              </UiSelectValue>
            </UiSelectTrigger>
            <UiSelectContent>
              <UiSelectItem value="keep">{{ t("entity.calendar.events.bulk.keep") }}</UiSelectItem>
              <UiSelectItem value="none">
                {{ t("entity.calendar.events.noCategory") }}
              </UiSelectItem>
              <UiSelectItem
                v-for="category in sortedCategories"
                :key="category.id"
                :value="String(category.id)"
              >
                <span class="bgc before:shrink-0" :class="`element-${category.color ?? 'none'}`">
                  {{ capitalize(category.name) }}
                </span>
              </UiSelectItem>
            </UiSelectContent>
          </UiSelect>
        </div>

        <div class="grid gap-2">
          <span id="bulk-visibility-label" class="text-sm font-medium">
            {{ t("entity.calendar.events.visibility") }}
          </span>
          <ChoiceToggle
            v-model="form.visibility"
            :options="visibilities"
            item-test-id="bulk-visibility"
            item-class="h-9 whitespace-nowrap max-md:flex-1 max-md:px-2"
            class="md:justify-self-start"
            aria-labelledby="bulk-visibility-label"
            data-testid="bulk-visibility"
          />
          <WarningNote v-if="stayingHiddenCount" data-testid="bulk-stays-hidden">
            {{
              t(
                "entity.calendar.events.bulk.staysHidden",
                { count: stayingHiddenCount },
                stayingHiddenCount
              )
            }}
          </WarningNote>
        </div>

        <div class="grid gap-2">
          <span id="bulk-place-label" class="text-sm font-medium">
            {{ t("entity.calendar.events.bulk.place") }}
          </span>
          <ChoiceToggle
            v-model="form.place"
            :options="places"
            item-test-id="bulk-place"
            item-class="h-9 whitespace-nowrap max-md:flex-1 max-md:px-2"
            class="md:justify-self-start"
            aria-labelledby="bulk-place-label"
            data-testid="bulk-place"
          />
          <UiInput
            v-if="form.place === 'change'"
            v-model="form.newPlace"
            autocomplete="off"
            :maxlength="EVENT_LOCATION_MAX"
            :placeholder="t('entity.calendar.events.bulk.newPlace')"
            :aria-label="t('entity.calendar.events.bulk.newPlace')"
            data-testid="bulk-new-place"
          />
          <WarningNote v-if="form.place !== 'keep' && placedCount" data-testid="bulk-places">
            {{
              t(
                form.place === "remove"
                  ? "entity.calendar.events.bulk.removesPlaces"
                  : "entity.calendar.events.bulk.replacesPlaces",
                { count: placedCount },
                placedCount
              )
            }}
          </WarningNote>
        </div>

        <footer class="flex justify-end gap-2">
          <UiButton
            type="button"
            variant="outline"
            :disabled="isUpdatingEvent"
            data-testid="bulk-cancel"
            @click="setOpen(false)"
          >
            {{ t("ui.action.cancel") }}
          </UiButton>
          <UiButton
            type="submit"
            class="gap-1.5"
            :disabled="isUpdatingEvent || !isValidFormEventChanges(form)"
            data-testid="bulk-save"
          >
            <PhCircleNotch
              v-if="isUpdatingEvent"
              size="18"
              class="animate-spin"
              aria-hidden="true"
            />
            {{ t("ui.action.save") }}
          </UiButton>
        </footer>
      </form>
    </UiDialogContent>
  </UiDialog>
</template>
