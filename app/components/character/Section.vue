<script lang="ts" setup>
import {
  PhArrowDown,
  PhArrowUp,
  PhDotsThreeVertical,
  PhEye,
  PhEyeClosed,
  PhPencilSimple,
  PhTrash
} from "@phosphor-icons/vue"
import type { CharacterSection } from "@@/models/Characters"
import { ghostOpen, itemDestructive } from "@/lib/interactive"

defineProps<{
  section: CharacterSection
  readOnly?: boolean
  isFirst?: boolean
  isLast?: boolean
}>()

const emit = defineEmits<{ edit: []; move: [step: 1 | -1]; toggle: []; delete: [] }>()
</script>

<template>
  <section :aria-labelledby="`section-title-${section.id}`" data-testid="character-section">
    <div class="flex items-start justify-between gap-3">
      <Heading
        :id="`section-title-${section.id}`"
        level="h2"
        tabindex="-1"
        class="min-w-0 outline-hidden"
      >
        <span class="min-w-0 wrap-anywhere">{{ section.title }}</span>
      </Heading>

      <div v-if="!readOnly" class="flex shrink-0 gap-1">
        <UiButton
          :id="`section-edit-${section.id}`"
          type="button"
          size="sm"
          variant="ghost"
          class="max-sm:w-9 max-sm:px-0"
          :aria-label="$t('entity.editOne', { entity: section.title })"
          data-testid="character-section-edit"
          @click="emit('edit')"
        >
          <PhPencilSimple size="18" />
          <span class="max-sm:hidden">{{ $t("ui.action.edit") }}</span>
        </UiButton>

        <UiDropdownMenu>
          <UiDropdownMenuTrigger as-child>
            <UiButton
              :id="`section-menu-${section.id}`"
              type="button"
              size="icon-sm"
              variant="ghost"
              :class="ghostOpen"
              :aria-label="$t('entity.character.section.actions', { title: section.title })"
              data-testid="character-section-menu"
            >
              <PhDotsThreeVertical size="22" weight="bold" />
            </UiButton>
          </UiDropdownMenuTrigger>

          <UiDropdownMenuContent align="end" :collision-padding="20">
            <UiDropdownMenuItem
              class="flex items-center gap-[1ch]"
              :disabled="isFirst"
              data-testid="character-section-up"
              @select="emit('move', -1)"
            >
              <PhArrowUp size="18" />
              {{ $t("entity.character.section.up") }}
            </UiDropdownMenuItem>
            <UiDropdownMenuItem
              class="flex items-center gap-[1ch]"
              :disabled="isLast"
              data-testid="character-section-down"
              @select="emit('move', 1)"
            >
              <PhArrowDown size="18" />
              {{ $t("entity.character.section.down") }}
            </UiDropdownMenuItem>
            <UiDropdownMenuItem
              class="flex items-center gap-[1ch]"
              data-testid="character-section-toggle"
              @select="emit('toggle')"
            >
              <PhEye v-if="section.hidden" size="18" />
              <PhEyeClosed v-else size="18" />
              {{ $t(`entity.character.section.${section.hidden ? "makePublic" : "makePrivate"}`) }}
            </UiDropdownMenuItem>
            <UiDropdownMenuSeparator />
            <UiDropdownMenuItem
              class="flex items-center gap-[1ch]"
              :class="itemDestructive"
              data-testid="character-section-delete"
              @select="emit('delete')"
            >
              <PhTrash size="18" />
              {{ $t("entity.character.section.delete") }}
            </UiDropdownMenuItem>
          </UiDropdownMenuContent>
        </UiDropdownMenu>
      </div>
    </div>

    <p
      v-if="section.hidden"
      class="mt-1 flex items-center gap-1.5 text-caption text-muted-foreground"
      data-testid="character-section-private"
    >
      <PhEyeClosed size="16" class="shrink-0" />
      {{ $t("entity.character.section.isPrivate") }}
    </p>

    <RichText
      v-if="section.content"
      class="content mt-3 max-w-[38rem] wrap-anywhere"
      :html="section.content"
    />
  </section>
</template>
