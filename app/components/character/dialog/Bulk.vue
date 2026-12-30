<script lang="ts" setup>
import { PhCircleNotch } from "@phosphor-icons/vue"
import type { Category } from "@@/models/Category"
import { isPrivateCharacter, type Character } from "@@/models/Characters"
import type { World } from "@@/models/World"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"
import {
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

const categoryIds = computed(() => categories.flatMap(({ id }) => id ?? []))
const newCategory = computed(() => categories.find(({ id }) => String(id) === form.value.category))
const stayingPrivateCount = computed(() => {
  if (form.value.visibility !== "public") return 0
  if (form.value.category === "keep") {
    return edited.value.filter((character) => isPrivateCharacter({ ...character, hidden: false }))
      .length
  }
  return newCategory.value?.hidden ? edited.value.length : 0
})
const canSave = computed(
  () => !isSaving.value && isValidFormCharacterChanges(form.value, categoryIds.value)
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
      body: { ids, changes: toCharacterChanges(form.value, categoryIds.value) }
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
        <div v-if="categories.length" class="grid gap-2">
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
                      ? t("entity.character.category.none")
                      : t("entity.character.list.bulk.keep")
                  }}
                </span>
              </UiSelectValue>
            </UiSelectTrigger>
            <UiSelectContent>
              <UiSelectItem value="keep">{{ t("entity.character.list.bulk.keep") }}</UiSelectItem>
              <UiSelectItem value="none">{{ t("entity.character.category.none") }}</UiSelectItem>
              <UiSelectItem
                v-for="category in categories"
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
