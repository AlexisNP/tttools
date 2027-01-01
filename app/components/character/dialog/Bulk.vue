<script lang="ts" setup>
import { PhCircleNotch } from "@phosphor-icons/vue"
import type { Category } from "@@/models/Category"
import { CHARACTER_CATEGORIES_MAX, isPrivateCharacter, type Character } from "@@/models/Characters"
import type { World } from "@@/models/World"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"
import { categoriesAfter } from "~/utils/category/categoryChanges"
import {
  hasTooManyCategories,
  isValidFormCharacterChanges,
  toCharacterChanges,
  toFormCharacterChanges,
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

const visibilities = computed(() => [
  { value: "keep" as const, label: t("entity.character.list.bulk.keep") },
  { value: "public" as const, label: t("entity.character.public") },
  { value: "private" as const, label: t("entity.character.private") }
])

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

const linked = computed(() => edited.value.map((character) => character.categories ?? []))
const categoriesOnceSaved = computed(() =>
  linked.value.map((owned) => categoriesAfter(form.value.categories, owned, categories))
)
const hasTooMany = computed(() => categoriesOnceSaved.value.some(hasTooManyCategories))
const stayingPrivateCount = computed(() =>
  form.value.visibility === "public"
    ? categoriesOnceSaved.value.filter((kept) =>
        isPrivateCharacter({ hidden: false, categories: kept })
      ).length
    : 0
)
const canSave = computed(
  () => !isSaving.value && !hasTooMany.value && isValidFormCharacterChanges(form.value)
)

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
        <CategoryBulkOptions
          v-if="categories.length"
          v-model="form.categories"
          kind="character"
          :categories
          :linked
          :error="
            hasTooMany
              ? t('entity.character.category.fullCharacter', { max: CHARACTER_CATEGORIES_MAX })
              : null
          "
        />

        <div class="grid gap-2">
          <span id="bulk-visibility-label" class="text-sm font-medium">
            {{ t("ui.contentState.label") }}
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
