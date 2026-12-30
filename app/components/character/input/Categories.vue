<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import { PhEyeClosed, PhMagnifyingGlass, PhPlus, PhX } from "@phosphor-icons/vue"
import { ghostHover } from "@/lib/interactive"
import { cn } from "@/lib/utils"
import type { Category } from "@@/models/Category"
import { CHARACTER_CATEGORIES_MAX } from "@@/models/Characters"
import { toSearchText } from "~/utils/text/search"

const SEARCHED_FROM = 9

const { categories, disabled = false } = defineProps<{
  categories: Category[]
  disabled?: boolean
}>()

const ids = defineModel<number[]>({ required: true })

const isOpen = ref(false)
const query = ref("")
const list = useTemplateRef<HTMLElement>("list")
const addButton = useTemplateRef<ComponentPublicInstance>("addButton")

const isChosen = ({ id }: Category) => id !== undefined && ids.value.includes(id)
const chosen = computed(() => categories.filter(isChosen))
const isFull = computed(() => chosen.value.length >= CHARACTER_CATEGORIES_MAX)
const isSearchable = computed(() => categories.length >= SEARCHED_FROM)
const found = computed(() => {
  const searched = toSearchText(query.value)
  return categories.filter(({ name }) => toSearchText(name).includes(searched))
})

watch(isOpen, (open) => {
  if (open) query.value = ""
})

function choose({ id }: Category, isAdded: boolean) {
  const others = chosen.value.flatMap((category) =>
    category.id === undefined || category.id === id ? [] : [category.id]
  )
  ids.value = isAdded && id !== undefined ? [...others, id] : others
}

async function remove(category: Category, index: number) {
  choose(category, false)
  await nextTick()
  const next = list.value?.querySelectorAll<HTMLElement>("[data-remove]")[index]
  const target = next ?? (addButton.value?.$el as HTMLElement | undefined)
  target?.focus()
}
</script>

<template>
  <div role="group">
    <UiPopover v-model:open="isOpen">
      <ul ref="list" class="flex flex-wrap items-center gap-2">
        <li
          v-for="(category, index) in chosen"
          :key="category.id"
          class="flex min-h-9 max-w-full items-center gap-1 rounded-md border border-border bg-card py-0.75 pl-2.5 text-sm"
          :class="disabled ? 'pr-2.5' : 'pr-1'"
          data-testid="character-category-chosen"
        >
          <span class="bgc min-w-0 before:shrink-0" :class="`element-${category.color ?? 'none'}`">
            <span class="min-w-0 wrap-anywhere">{{ capitalize(category.name) }}</span>
          </span>
          <UiButton
            v-if="!disabled"
            type="button"
            variant="ghost"
            size="icon-xs"
            class="shrink-0"
            data-remove
            :aria-label="
              $t('entity.character.category.removeOne', { category: capitalize(category.name) })
            "
            data-testid="character-category-remove"
            @click="remove(category, index)"
          >
            <PhX size="14" aria-hidden="true" />
          </UiButton>
        </li>
        <li v-if="categories.length || disabled">
          <UiPopoverTrigger as-child>
            <UiButton
              ref="addButton"
              type="button"
              variant="outline"
              size="sm"
              class="gap-1.5"
              :disabled
              data-testid="character-category-add"
            >
              <PhPlus size="16" aria-hidden="true" />
              {{ $t("entity.character.category.add") }}
            </UiButton>
          </UiPopoverTrigger>
        </li>
      </ul>

      <UiPopoverContent
        align="start"
        :reference="list ?? undefined"
        :aria-label="$t('entity.category.namePlural')"
        class="grid max-h-(--reka-popper-available-height) w-(--reka-popper-anchor-width) grid-rows-[auto_minmax(0,1fr)_auto] p-0"
        data-testid="character-category-options"
      >
        <div v-if="isSearchable" class="relative border-b border-border p-2">
          <PhMagnifyingGlass
            size="16"
            class="pointer-events-none absolute top-1/2 left-5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <UiInput
            v-model="query"
            type="search"
            autocomplete="off"
            class="h-9 pl-9"
            :placeholder="$t('entity.category.search')"
            :aria-label="$t('entity.category.search')"
            data-testid="character-category-search"
          />
        </div>
        <ul class="row-start-2 max-h-72 overflow-y-auto p-1">
          <li v-for="category in found" :key="category.id">
            <label
              :class="
                cn(
                  'flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md px-2 py-1 text-sm transition-colors',
                  ghostHover,
                  isFull && !isChosen(category) && 'pointer-events-none text-muted-foreground'
                )
              "
              data-testid="character-category-option"
            >
              <UiCheckbox
                :model-value="isChosen(category)"
                :disabled="isFull && !isChosen(category)"
                @update:model-value="choose(category, $event === true)"
              />
              <span
                class="bgc min-w-0 flex-1 before:shrink-0"
                :class="`element-${category.color ?? 'none'}`"
              >
                <span class="min-w-0 wrap-anywhere">{{ capitalize(category.name) }}</span>
              </span>
              <PhEyeClosed
                v-if="category.hidden"
                size="16"
                class="shrink-0 text-muted-foreground"
                role="img"
                :aria-label="$t('entity.character.category.private')"
              />
            </label>
          </li>
          <li v-if="!found.length" class="px-2 py-3 text-sm text-muted-foreground">
            {{ $t("entity.category.notFoundAny") }}
          </li>
        </ul>
        <p
          class="row-start-3 border-t border-border px-3 py-2 text-caption text-muted-foreground empty:hidden"
          role="status"
          data-testid="character-category-full"
        >
          <template v-if="isFull">
            {{ $t("entity.character.category.fullCharacter", { max: CHARACTER_CATEGORIES_MAX }) }}
          </template>
        </p>
      </UiPopoverContent>
    </UiPopover>
  </div>
</template>
