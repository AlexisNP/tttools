<script lang="ts" setup>
import { PhCircleNotch, PhX } from "@phosphor-icons/vue"
import type { Category } from "@@/models/Category"
import { CHARACTER_CATEGORIES_MAX, type Character } from "@@/models/Characters"
import type { World } from "@@/models/World"
import { useToast } from "~/components/ui/toast"
import { ToastLifetime } from "~/components/ui/toast/use-toast"
import {
  areValidFormCategories,
  deletedCategories,
  toCategories,
  toFormCategories,
  type FormCategory
} from "~/utils/category/categoryForm"

const { open, world, characters, categories, hasFailed } = defineProps<{
  open: boolean
  world: World
  characters: Character[]
  categories?: Category[]
  hasFailed?: boolean
}>()

const emit = defineEmits<{ saved: []; close: []; retry: [] }>()

const { t } = useI18n()
const { toast } = useToast()
const { tellIfBanned } = useAccountBan()

const texts = computed(() => ({ world: world.name, max: CHARACTER_CATEGORIES_MAX }))
const form = ref<FormCategory[]>()
const isLoading = ref(false)
const hasError = ref(false)

watch(
  [() => open, () => categories],
  ([isOpen, stored], [wasOpen]) => {
    if (!isOpen || (wasOpen && form.value)) return
    form.value = stored && toFormCategories(stored)
    hasError.value = false
    isLoading.value = false
  },
  { immediate: true }
)

const lost = computed(() =>
  deletedCategories(categories ?? [], form.value ?? [])
    .map((category) => ({
      category,
      count: characters.filter((character) =>
        character.categories?.some(({ id }) => id === category.id)
      ).length
    }))
    .filter(({ count }) => count > 0)
)
const canSave = computed(
  () => !!form.value && areValidFormCategories(form.value) && !isLoading.value
)

function close() {
  if (!isLoading.value) emit("close")
}

async function submit() {
  if (!canSave.value || !form.value) return
  isLoading.value = true
  hasError.value = false
  const { error } = await tryCatch(
    $fetch<unknown>(`/api/worlds/${world.id}/character-categories`, {
      method: "PUT",
      body: { categories: toCategories(form.value) }
    })
  )
  if (error) {
    isLoading.value = false
    hasError.value = !tellIfBanned(error)
    return
  }
  toast({
    title: t("entity.character.category.saved"),
    variant: "success",
    duration: ToastLifetime.SHORT
  })
  emit("saved")
}
</script>

<template>
  <UiAlertDialog :open>
    <UiAlertDialogContent
      class="max-w-2xl max-md:inset-0 max-md:max-h-full max-md:w-full max-md:max-w-full max-md:translate-0 max-md:content-start max-md:rounded-none"
      @escape-key-down="close"
    >
      <UiAlertDialogTitle class="pr-10 text-2xl">
        {{ $t("entity.category.namePlural") }}
      </UiAlertDialogTitle>
      <UiAlertDialogDescription class="sr-only">
        {{ $t("entity.character.category.form.description", texts) }}
      </UiAlertDialogDescription>

      <UiButton
        type="button"
        size="icon"
        variant="ghost"
        class="absolute top-4 right-4"
        :title="$t('ui.action.close')"
        :aria-label="$t('ui.action.close')"
        @click="close"
      >
        <PhX size="20" />
      </UiButton>

      <form
        class="grid min-w-0 gap-6"
        data-testid="character-categories-form"
        @submit.prevent="submit"
      >
        <CalendarInputCategories
          v-if="form"
          v-model="form"
          i18n-prefix="entity.character.category.form"
          :i18n-values="texts"
        />
        <div v-else-if="hasFailed" class="grid justify-items-start gap-2">
          <FieldError role="alert" data-testid="character-categories-load-error">
            {{ $t("entity.character.category.loadError") }}
          </FieldError>
          <UiButton type="button" variant="outline" size="sm" @click="emit('retry')">
            {{ $t("ui.action.retry") }}
          </UiButton>
        </div>
        <p v-else role="status" class="flex items-center gap-2 text-sm text-muted-foreground">
          <PhCircleNotch size="18" class="animate-spin" />
          {{ $t("entity.isLoading") }}
        </p>

        <WarningNote v-if="form && lost.length" data-testid="character-categories-lost">
          <p>{{ $t("entity.character.category.lost") }}</p>
          <ul class="list-disc pl-5">
            <li v-for="{ category, count } in lost" :key="category.id" class="wrap-anywhere">
              {{
                $t(
                  "entity.character.category.lostCount",
                  { category: capitalize(category.name), count },
                  count
                )
              }}
            </li>
          </ul>
        </WarningNote>
        <FieldError v-if="hasError" role="alert" data-testid="character-categories-save-error">
          {{ $t("entity.character.category.saveError") }}
        </FieldError>

        <footer class="flex justify-end gap-2">
          <UiButton type="button" variant="outline" :disabled="isLoading" @click="close">
            {{ $t("ui.action.cancel") }}
          </UiButton>
          <UiButton :disabled="!canSave" data-testid="character-categories-save">
            <PhCircleNotch v-if="isLoading" size="18" class="animate-spin" />
            {{ $t("ui.action.save") }}
          </UiButton>
        </footer>
      </form>
    </UiAlertDialogContent>
  </UiAlertDialog>
</template>
