<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import { PhEyeClosed, PhPencilSimple, PhTrash } from "@phosphor-icons/vue"
import { focusRing, ghostHover } from "@/lib/interactive"
import { cn } from "@/lib/utils"
import { isPrivateCharacter, type Character } from "@@/models/Characters"

const {
  character,
  showCategory = false,
  editable = false,
  loading = false
} = defineProps<{
  character: Character
  showCategory?: boolean
  editable?: boolean
  loading?: boolean
}>()

const selected = defineModel<boolean>("selected", { required: true })

const emit = defineEmits<{ edit: []; delete: [] }>()

const { t } = useI18n()

const dates = computed(() => cardDates(character))

const editButton = useTemplateRef<ComponentPublicInstance>("editButton")
const deleteButton = useTemplateRef<ComponentPublicInstance>("deleteButton")

function focus(action: "edit" | "delete") {
  const button = action === "edit" ? editButton.value : deleteButton.value
  ;(button?.$el as HTMLElement | undefined)?.focus()
}

defineExpose({ id: character.id, focus })
</script>

<template>
  <li
    :class="
      cn(
        'flex items-center gap-0.5 p-1 first:rounded-t-md last:rounded-b-md md:gap-1 md:px-2',
        selected && 'bg-muted'
      )
    "
    :data-selected="selected"
    data-testid="character-row"
  >
    <label class="grid h-11 w-8 shrink-0 cursor-pointer place-items-center">
      <UiCheckbox
        v-model="selected"
        :aria-label="t('entity.character.list.selectOne', { name: character.name })"
        data-testid="character-row-select"
      />
    </label>

    <NuxtLink
      :to="`/my/characters/${character.id}`"
      :class="
        cn(
          'group flex min-w-0 flex-1 items-center gap-2.5 rounded-md p-1.5 transition-colors md:gap-3',
          focusRing,
          ghostHover,
          selected && 'hover:bg-muted-pressed'
        )
      "
      data-testid="character-row-link"
    >
      <CharacterPortrait :image="character.portraitPath" variant="row" />

      <span class="grid min-w-0 flex-1 lg:flex lg:items-center lg:gap-3">
        <span class="grid min-w-0 lg:flex lg:flex-1 lg:items-center lg:gap-3">
          <span
            class="font-medium wrap-anywhere lg:max-w-[60%] lg:shrink-0 lg:truncate"
            data-testid="character-row-name"
          >
            {{ character.name }}
          </span>
          <span
            v-if="character.description"
            :class="
              cn(
                'min-w-0 truncate text-sm text-muted-foreground lg:flex-1',
                selected && 'group-hover:text-foreground',
                showCategory && 'max-lg:hidden'
              )
            "
            data-testid="character-row-summary"
          >
            {{ character.description }}
          </span>
        </span>
        <span
          v-if="showCategory"
          class="bgc min-w-0 text-sm before:shrink-0 lg:w-44 lg:shrink-0 xl:w-52"
          :class="`element-${character.category?.color ?? 'none'}`"
          data-testid="character-row-category"
        >
          <span class="truncate">
            {{
              character.category
                ? capitalize(character.category.name)
                : t("entity.character.category.none")
            }}
          </span>
        </span>
      </span>

      <span
        v-if="dates"
        :class="
          cn(
            'shrink-0 text-right text-sm text-muted-foreground max-md:hidden md:min-w-28',
            selected && 'group-hover:text-foreground'
          )
        "
        data-testid="character-row-dates"
      >
        {{ t(`entity.character.${dates.key}`, dates.years) }}
      </span>
      <span v-else-if="showCategory" class="min-w-28 max-md:hidden" aria-hidden="true" />
      <span class="flex w-4.5 shrink-0 max-md:empty:hidden">
        <PhEyeClosed
          v-if="isPrivateCharacter(character)"
          size="18"
          class="text-muted-foreground"
          role="img"
          :aria-label="t('entity.character.private')"
          data-testid="character-row-private"
        />
      </span>
    </NuxtLink>

    <UiButton
      v-if="editable"
      ref="editButton"
      type="button"
      variant="ghost"
      size="icon-sm"
      :class="cn('shrink-0 max-md:hidden', selected && 'hover:bg-muted-pressed')"
      :aria-label="t('entity.character.editTitle', { name: character.name })"
      :aria-busy="loading"
      data-testid="character-row-edit"
      @click="emit('edit')"
    >
      <PhPencilSimple size="18" aria-hidden="true" />
    </UiButton>
    <UiButton
      ref="deleteButton"
      type="button"
      variant="ghost"
      size="icon-sm"
      :class="cn('shrink-0 max-md:hidden', selected && 'hover:bg-muted-pressed')"
      :aria-label="t('entity.deleteOne', { entity: character.name })"
      data-testid="character-row-delete"
      @click="emit('delete')"
    >
      <PhTrash size="18" aria-hidden="true" />
    </UiButton>
  </li>
</template>
