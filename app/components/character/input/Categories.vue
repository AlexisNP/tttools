<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import { PhEye, PhEyeClosed, PhPlus, PhX } from "@phosphor-icons/vue"
import type { Category } from "@@/models/Category"
import { CHARACTER_CATEGORIES_MAX } from "@@/models/Characters"

const { categories, disabled = false } = defineProps<{
  categories: Category[]
  disabled?: boolean
}>()

const ids = defineModel<number[]>({ required: true })
const secretIds = defineModel<number[]>("secretIds", { default: () => [] })

const isOpen = ref(false)
const list = useTemplateRef<HTMLElement>("list")
const addButton = useTemplateRef<ComponentPublicInstance>("addButton")

const isChosen = ({ id }: Category) => id !== undefined && ids.value.includes(id)
const isSecret = ({ id }: Category) => id !== undefined && secretIds.value.includes(id)
const chosen = computed(() => categories.filter(isChosen))
const isFull = computed(() => chosen.value.length >= CHARACTER_CATEGORIES_MAX)

function toggle(category: Category) {
  const kept = chosen.value.filter(({ id }) => id !== category.id)
  const next = isChosen(category) ? kept : [...kept, category]
  ids.value = next.flatMap(({ id }) => id ?? [])
  if (isSecret(category)) toggleSecret(category)
}

function toggleSecret(category: Category) {
  secretIds.value = isSecret(category)
    ? secretIds.value.filter((id) => id !== category.id)
    : [...secretIds.value, category.id!]
}

async function remove(category: Category, index: number) {
  toggle(category)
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
          <template v-if="!category.hidden">
            <UiButton
              v-if="!disabled"
              type="button"
              variant="ghost"
              size="icon-xs"
              class="shrink-0"
              :aria-label="
                $t(`entity.character.category.${isSecret(category) ? 'showOne' : 'hideOne'}`, {
                  category: capitalize(category.name)
                })
              "
              data-testid="character-category-secret"
              @click="toggleSecret(category)"
            >
              <component
                :is="isSecret(category) ? PhEyeClosed : PhEye"
                size="16"
                aria-hidden="true"
              />
            </UiButton>
            <PhEyeClosed
              v-else-if="isSecret(category)"
              size="16"
              class="shrink-0"
              role="img"
              :aria-label="$t('entity.character.category.hidden')"
              data-testid="character-category-is-secret"
            />
          </template>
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
        class="grid max-h-(--reka-popper-available-height) w-(--reka-popper-anchor-width) grid-cols-1 grid-rows-[minmax(0,1fr)_auto] p-0"
        data-testid="character-category-options"
      >
        <CharacterInputCategoryOptions
          :categories
          :checked="isChosen"
          :is-disabled="(category) => isFull && !isChosen(category)"
          @toggle="toggle"
        />
        <p
          class="border-t border-border px-3 py-2 text-caption text-muted-foreground empty:hidden"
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
