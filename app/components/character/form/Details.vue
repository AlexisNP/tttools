<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import { PhCalendarDots, PhCircleNotch } from "@phosphor-icons/vue"
import type { Calendar } from "@@/models/CalendarConfig"
import {
  CHARACTER_CATEGORIES_MAX,
  CHARACTER_NAME_MAX,
  CHARACTER_PRONOUNS_MAX,
  CHARACTER_SUMMARY_MAX,
  type Character
} from "@@/models/Characters"
import type { World } from "@@/models/World"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"
import {
  datesOnCalendar,
  isDeathFirst,
  isValidFormCharacter,
  isValidFormWiki,
  keepYears,
  toCharacter,
  toFormCharacter
} from "~/utils/character/characterForm"
import { mainFirst } from "~/utils/calendar/mainCalendar"
import { saveImage } from "~/utils/browser/imageForm"

const { character, world, calendars } = defineProps<{
  character?: Character
  world: World
  calendars: Calendar[]
}>()

const emit = defineEmits<{ saved: [id: number]; cancel: [] }>()

const id = useId()
const { t, locale } = useI18n()
const { toast } = useToast()
const { tellIfBanned } = useAccountBan()
const { setDatesCalendar } = useCalendar()

const form = ref(toFormCharacter(character, calendars))
const sortedCalendars = computed(() => mainFirst(calendars))
const hasDate = computed(() => !!form.value.birth.date || !!form.value.death.date)
const onCalendar = computed(() => datesOnCalendar(form.value))
const isWikiValid = computed(() => isValidFormWiki(form.value.wiki))
const deathFirst = computed(() => isDeathFirst(form.value))

watch(
  () => form.value.calendarId,
  (calendarId) => {
    const calendar = calendars.find((other) => other.id === calendarId)
    if (calendar) setDatesCalendar(calendar)
  },
  { immediate: true }
)

const onlyYearsKept = ref(false)
const calendarId = computed({
  get: () => String(form.value.calendarId),
  set: (value) => {
    if (Number(value) === form.value.calendarId) return
    for (const field of [form.value.birth, form.value.death]) {
      if (!field.date || field.yearOnly) continue
      field.date = keepYears(field.date)
      field.yearOnly = true
      onlyYearsKept.value = true
    }
    form.value.calendarId = Number(value)
  }
})

const { categories, hasFailed: hasCategoriesFailed } = useCharacterCategories(world.id!)
const categoryChoices = computed(() => categories.value ?? character?.categories ?? [])
const chosenCategories = computed(() =>
  categoryChoices.value.filter(({ id }) => id !== undefined && form.value.categoryIds.includes(id))
)
const privateCategories = computed(() =>
  chosenCategories.value.filter(
    ({ id, hidden }) => hidden && !form.value.secretCategoryIds.includes(id!)
  )
)
const makesPrivate = computed(() => {
  const names = privateCategories.value.map(({ name }) => capitalize(name))
  if (!names.length || form.value.hidden) return null
  const list = new Intl.ListFormat(locale.value, { type: "conjunction" }).format(names)
  return t("entity.character.category.makesPrivate", { categories: list }, names.length)
})

const visibilities = computed(() => [
  { value: "private" as const, label: t("entity.character.private") },
  { value: "public" as const, label: t("entity.character.public") }
])
const visibility = computed({
  get: () => (form.value.hidden ? "private" : "public"),
  set: (value) => {
    form.value.hidden = value === "private"
  }
})

const visibilityHelp = computed(() =>
  visibility.value === "public" && privateCategories.value.length
    ? t("entity.character.privateByCategory")
    : t(`entity.character.${visibility.value}Help`, { world: world.name })
)

const nameField = useTemplateRef<ComponentPublicInstance>("nameField")
onMounted(async () => {
  await nextTick()
  ;(nameField.value?.$el as HTMLElement | undefined)?.focus()
})

const isLoading = ref(false)
const hasError = ref(false)
const canSave = computed(() => isValidFormCharacter(form.value) && !isLoading.value)

async function submit() {
  if (!canSave.value) return
  isLoading.value = true
  hasError.value = false

  const { categoryIds: _, secretCategoryIds, ...fields } = toCharacter(form.value)
  const categoryIds = chosenCategories.value.map(({ id }) => id!)
  const details = categories.value
    ? {
        ...fields,
        categoryIds,
        secretCategoryIds: categoryIds.filter((id) => secretCategoryIds?.includes(id))
      }
    : fields
  const { data: saved, error } = await tryCatch(
    character
      ? $fetch<{ id: number }>(`/api/characters/${character.id}`, {
          method: "PATCH",
          body: details
        })
      : $fetch<{ id: number }>("/api/characters/create", {
          method: "POST",
          body: { ...details, worldId: world.id }
        })
  )
  if (error) {
    hasError.value = !tellIfBanned(error)
    isLoading.value = false
    return
  }

  const { error: portraitError } = await tryCatch(
    saveImage(
      `/api/characters/${saved.id}/portrait`,
      "portrait",
      character?.portraitPath,
      form.value.portrait
    )
  )
  isLoading.value = false
  if (!portraitError || !tellIfBanned(portraitError)) {
    toast({
      title: portraitError
        ? t("entity.character.portrait.saveError")
        : t(`entity.character.${character ? "saved" : "created"}`, { name: details.name }),
      variant: portraitError ? "destructive" : "success",
      duration: portraitError ? ToastLifetime.MEDIUM : ToastLifetime.SHORT
    })
  }
  emit("saved", saved.id)
}
</script>

<template>
  <form class="grid grid-cols-1 gap-6" data-testid="character-form" @submit.prevent="submit">
    <CharacterInputPortrait v-model="form.portrait">
      <div class="grid gap-2">
        <UiLabel :for="`${id}-name`">{{ $t("entity.character.name") }}</UiLabel>
        <UiInput
          :id="`${id}-name`"
          ref="nameField"
          v-model="form.name"
          required
          :maxlength="CHARACTER_NAME_MAX"
          data-testid="character-name"
        />
      </div>
    </CharacterInputPortrait>

    <div class="grid gap-2">
      <UiLabel :for="`${id}-pronouns`">{{ $t("entity.character.pronouns") }}</UiLabel>
      <UiInput
        :id="`${id}-pronouns`"
        v-model="form.pronouns"
        autocomplete="off"
        :maxlength="CHARACTER_PRONOUNS_MAX"
        :aria-describedby="`${id}-pronouns-help`"
        data-testid="character-pronouns-field"
      />
      <p :id="`${id}-pronouns-help`" class="text-caption text-muted-foreground">
        {{ $t("entity.character.pronounsHelp") }}
      </p>
    </div>

    <div class="grid gap-2">
      <UiLabel :for="`${id}-summary`">{{ $t("entity.character.summary") }}</UiLabel>
      <UiInput
        :id="`${id}-summary`"
        v-model="form.description"
        :maxlength="CHARACTER_SUMMARY_MAX"
        :aria-describedby="`${id}-summary-help`"
        data-testid="character-description"
      />
      <p :id="`${id}-summary-help`" class="text-caption text-muted-foreground">
        {{ $t("entity.character.summaryHelp") }}
      </p>
    </div>

    <div class="grid grid-cols-1 gap-2">
      <span :id="`${id}-categories`" class="text-sm leading-none font-medium">
        {{ $t("entity.category.namePlural") }}
      </span>
      <CategoryPicker
        v-model="form.categoryIds"
        v-model:secret-ids="form.secretCategoryIds"
        kind="character"
        :max="CHARACTER_CATEGORIES_MAX"
        :full-text="
          $t('entity.character.category.fullCharacter', { max: CHARACTER_CATEGORIES_MAX })
        "
        :categories="categoryChoices"
        :disabled="!categories"
        :aria-labelledby="`${id}-categories`"
        :aria-describedby="`${id}-category-help`"
      />
      <div :id="`${id}-category-help`">
        <FieldError v-if="hasCategoriesFailed" data-testid="character-category-error">
          {{ $t("entity.character.category.loadError") }}
        </FieldError>
        <p v-else class="text-caption text-muted-foreground">
          {{ $t("entity.character.category.help") }}
        </p>
      </div>
      <WarningNote v-if="makesPrivate" data-testid="character-category-private">
        {{ makesPrivate }}
      </WarningNote>
    </div>

    <div class="grid justify-items-start gap-2">
      <span :id="`${id}-visibility`" class="text-sm leading-none font-medium">
        {{ $t("ui.contentState.label") }}
      </span>
      <ChoiceToggle
        v-model="visibility"
        :options="visibilities"
        item-test-id="character"
        size="sm"
        :aria-labelledby="`${id}-visibility`"
        :aria-describedby="`${id}-visibility-help`"
      />
      <p :id="`${id}-visibility-help`" class="text-caption wrap-anywhere text-muted-foreground">
        {{ visibilityHelp }}
      </p>
    </div>

    <div class="grid grid-cols-1 gap-6 border-t pt-6">
      <div v-if="sortedCalendars.length" class="grid grid-cols-1 gap-2">
        <UiLabel :for="`${id}-calendar`">{{ $t("entity.character.dates.calendar") }}</UiLabel>
        <UiSelect v-model="calendarId">
          <UiSelectTrigger
            :id="`${id}-calendar`"
            class="min-w-0"
            data-testid="character-calendar-select"
          >
            <span class="truncate"><UiSelectValue /></span>
          </UiSelectTrigger>
          <UiSelectContent position="popper">
            <UiSelectGroup>
              <UiSelectItem
                v-for="calendar in sortedCalendars"
                :key="calendar.id"
                :value="String(calendar.id)"
              >
                {{ calendar.name }}
              </UiSelectItem>
            </UiSelectGroup>
          </UiSelectContent>
        </UiSelect>
        <p
          v-if="onlyYearsKept"
          role="status"
          class="text-caption text-muted-foreground"
          data-testid="character-only-years"
        >
          {{ $t("entity.character.dates.changedCalendar") }}
        </p>
      </div>

      <div class="grid gap-6 sm:grid-cols-2">
        <CharacterInputDate
          v-model="form.birth"
          :label="$t('entity.character.birthDate')"
          :has-calendar="sortedCalendars.length > 0"
          data-testid="character-birth"
        />
        <CharacterInputDate
          v-model="form.death"
          :label="$t('entity.character.deathDate')"
          :has-calendar="sortedCalendars.length > 0"
          data-testid="character-death"
        />
      </div>
      <FieldError v-if="deathFirst" role="alert" data-testid="character-death-first">
        {{ $t("entity.character.dates.deathFirst") }}
      </FieldError>
      <div v-if="hasDate" class="-mt-3 grid gap-1.5 text-caption">
        <p v-if="onCalendar" class="flex gap-1.5" data-testid="character-on-calendar">
          <PhCalendarDots size="16" class="mt-0.5 shrink-0" aria-hidden="true" />
          {{ $t(`entity.character.dates.onCalendar.${onCalendar}`) }}
        </p>
        <p class="text-muted-foreground">
          {{ $t("entity.character.dates.hideHelp") }}
        </p>
      </div>
    </div>

    <div class="grid gap-2 border-t pt-6">
      <UiLabel :for="`${id}-wiki`">{{ $t("entity.character.wiki") }}</UiLabel>
      <UiInput
        :id="`${id}-wiki`"
        v-model="form.wiki"
        inputmode="url"
        placeholder="https://"
        :aria-invalid="!isWikiValid || undefined"
        :aria-describedby="isWikiValid ? undefined : `${id}-wiki-error`"
        data-testid="character-wiki-field"
      />
      <FieldError v-if="!isWikiValid" :id="`${id}-wiki-error`" data-testid="character-wiki-error">
        {{ $t("entity.character.wikiError") }}
      </FieldError>
    </div>

    <FieldError v-if="hasError" role="alert" data-testid="character-save-error">
      {{ $t("entity.character.saveError") }}
    </FieldError>

    <p v-if="!character" class="text-sm text-muted-foreground">
      {{ $t("entity.character.sectionsLater") }}
    </p>

    <footer class="flex justify-end gap-2">
      <UiButton type="button" variant="outline" :disabled="isLoading" @click="emit('cancel')">
        {{ $t("ui.action.cancel") }}
      </UiButton>
      <UiButton :disabled="!canSave" data-testid="character-save">
        <PhCircleNotch v-if="isLoading" size="18" class="animate-spin" />
        {{ $t(character ? "ui.action.save" : "entity.character.create") }}
      </UiButton>
    </footer>
  </form>
</template>
