<script lang="ts" setup>
import { PhCircleNotch } from "@phosphor-icons/vue"
import type { Category } from "@@/models/Category"
import { CHARACTER_CATEGORIES_MAX, type Character } from "@@/models/Characters"
import type { World } from "@@/models/World"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"
import {
  categoriesAfter,
  categoryCounts,
  categoryShare,
  hasTooManyCategories,
  isValidFormCharacterChanges,
  toCharacterChanges,
  toFormCharacterChanges,
  toggleCategory,
  type FormCharacterChanges
} from "~/utils/character/characterChangesForm"

const { open, characters, categories, world } = defineProps<{
  open: boolean
  characters: Character[]
  categories: Category[]
  world: World
}>()

const emit = defineEmits<{ saved: []; close: []; closed: [event: Event] }>()

const { t } = useI18n()
const { toast } = useToast()
const { tellIfBanned } = useAccountBan()

const visibilities = [
  { value: "keep", label: "entity.character.list.bulk.keep" },
  { value: "public", label: "entity.character.public" },
  { value: "private", label: "entity.character.private" }
] as const

const edited = shallowRef<Character[]>([])
const form = ref<FormCharacterChanges>(toFormCharacterChanges())
const isSaving = ref(false)

watch(
  () => open,
  (isOpen) => {
    if (!isOpen) return
    edited.value = characters
    form.value = toFormCharacterChanges()
    isSaving.value = false
  },
  { immediate: true }
)

const counts = computed(() => categoryCounts(edited.value))
const countOf = ({ id }: Category) => counts.value.get(id) ?? 0
const storedShare = (category: Category) => categoryShare(countOf(category), edited.value.length)
function shareOf(category: Category) {
  const change = form.value.categories.get(category.id!)
  return change ? change === "add" : storedShare(category)
}

const categoriesOnceSaved = computed(() =>
  edited.value.map((character) => categoriesAfter(form.value, character, categories))
)
const hasTooMany = computed(() => categoriesOnceSaved.value.some(hasTooManyCategories))
const stayingPrivateCount = computed(() =>
  form.value.visibility === "public"
    ? categoriesOnceSaved.value.filter((kept) => kept.some(({ hidden }) => hidden)).length
    : 0
)
const canSave = computed(
  () => !isSaving.value && !hasTooMany.value && isValidFormCharacterChanges(form.value)
)

function setVisibility(value: unknown) {
  const chosen = visibilities.find((option) => option.value === value)
  if (chosen) form.value.visibility = chosen.value
}

function close() {
  if (!isSaving.value) emit("close")
}

async function save() {
  if (!canSave.value) return
  isSaving.value = true
  const ids = edited.value.map(({ id }) => id)
  const { error } = await tryCatch(
    $fetch<unknown>(`/api/worlds/${world.id}/characters`, {
      method: "PATCH",
      body: { ids, changes: toCharacterChanges(form.value) }
    })
  )

  if (error) {
    isSaving.value = false
    if (tellIfBanned(error)) return
    toast({
      title: t("entity.character.list.bulk.error"),
      variant: "destructive",
      duration: ToastLifetime.LONG
    })
    return
  }

  toast({
    title: t("entity.character.list.bulk.done", { count: ids.length }, ids.length),
    variant: "success",
    duration: ToastLifetime.MEDIUM
  })
  emit("saved")
}
</script>

<template>
  <UiDialog :open @update:open="close">
    <UiDialogContent
      class="max-w-140 max-md:inset-0 max-md:max-h-full max-md:w-full max-md:max-w-full max-md:translate-0 max-md:content-start max-md:rounded-none"
      @close-auto-focus="emit('closed', $event)"
    >
      <UiDialogHeader class="pr-6 text-left">
        <UiDialogTitle>
          {{ t("entity.character.list.bulk.title", { count: edited.length }, edited.length) }}
        </UiDialogTitle>
        <UiDialogDescription>{{ t("entity.character.list.bulk.hint") }}</UiDialogDescription>
      </UiDialogHeader>

      <form class="grid min-w-0 gap-5" data-testid="characters-bulk-form" @submit.prevent="save">
        <div
          v-if="categories.length"
          class="grid grid-cols-1 gap-2"
          role="group"
          aria-labelledby="bulk-categories-label"
          aria-describedby="bulk-categories-hint"
          data-testid="bulk-categories"
        >
          <span id="bulk-categories-label" class="text-sm font-medium">
            {{ t("entity.category.namePlural") }}
          </span>
          <CharacterInputCategoryOptions
            :categories
            :checked="shareOf"
            divided
            class="overflow-hidden rounded-md border border-input bg-field"
            @toggle="toggleCategory(form, $event.id!, storedShare($event))"
          >
            <template #default="{ category }">
              <span
                v-if="shareOf(category) === 'indeterminate'"
                class="shrink-0 text-caption text-muted-foreground"
              >
                {{
                  t("entity.character.list.bulk.part", {
                    count: countOf(category),
                    total: edited.length
                  })
                }}
              </span>
            </template>
          </CharacterInputCategoryOptions>
          <p id="bulk-categories-hint" class="text-caption text-muted-foreground">
            {{ t("entity.character.list.bulk.categoriesHint") }}
          </p>
          <FieldError v-if="hasTooMany" role="alert" data-testid="bulk-too-many-categories">
            {{ t("entity.character.category.fullCharacter", { max: CHARACTER_CATEGORIES_MAX }) }}
          </FieldError>
        </div>

        <div class="grid gap-2">
          <span id="bulk-visibility-label" class="text-sm font-medium">
            {{ t("ui.contentState.label") }}
          </span>
          <UiToggleGroup
            type="single"
            variant="outline"
            class="md:justify-self-start"
            :model-value="form.visibility"
            aria-labelledby="bulk-visibility-label"
            data-testid="bulk-visibility"
            @update:model-value="setVisibility"
          >
            <UiToggleGroupItem
              v-for="option in visibilities"
              :key="option.value"
              :value="option.value"
              class="h-9 whitespace-nowrap max-md:flex-1 max-md:px-2"
              :data-testid="`bulk-visibility-${option.value}`"
            >
              {{ t(option.label) }}
            </UiToggleGroupItem>
          </UiToggleGroup>
          <WarningNote v-if="stayingPrivateCount" data-testid="bulk-stays-private">
            {{
              t(
                "entity.character.list.bulk.staysPrivate",
                { count: stayingPrivateCount },
                stayingPrivateCount
              )
            }}
          </WarningNote>
        </div>

        <footer class="flex justify-end gap-2">
          <UiButton
            type="button"
            variant="outline"
            :disabled="isSaving"
            data-testid="bulk-cancel"
            @click="close"
          >
            {{ t("ui.action.cancel") }}
          </UiButton>
          <UiButton type="submit" class="gap-1.5" :disabled="!canSave" data-testid="bulk-save">
            <PhCircleNotch v-if="isSaving" size="18" class="animate-spin" aria-hidden="true" />
            {{ t("ui.action.save") }}
          </UiButton>
        </footer>
      </form>
    </UiDialogContent>
  </UiDialog>
</template>
