<script lang="ts" setup>
import {
  PhDotsThreeVertical,
  PhEye,
  PhEyeClosed,
  PhPencilSimple,
  PhTrash,
  PhWarning
} from "@phosphor-icons/vue"
import type { Relationship } from "@@/models/Relationships"
import { ghostOpen, itemDestructive } from "@/lib/interactive"
import { targetName } from "~/utils/character/relationshipForm"
import { targetLink } from "~/utils/character/targetLink"

const { relationship, readOnly = false } = defineProps<{
  relationship: Relationship
  readOnly?: boolean
}>()

const emit = defineEmits<{ edit: []; toggle: []; delete: [] }>()

const TARGET_MARKS = {
  character: "targetCharacter",
  category: "targetCategory",
  event: "targetEvent"
} as const

const name = computed(() => targetName(relationship.target))
const link = computed(() => targetLink(relationship.target, readOnly))
const event = computed(() => relationship.target.event)
const mark = computed(() => {
  if (relationship.hidden) return "hidden"
  if (!relationship.target.isPrivate || event.value?.isOrphaned) return undefined
  return TARGET_MARKS[relationship.target.type]
})
</script>

<template>
  <div class="flex items-start gap-2.5" data-testid="character-relationship">
    <CharacterRelationshipPicture :target="relationship.target" />
    <div class="min-w-0 flex-1 leading-snug">
      <p class="font-medium wrap-anywhere" data-testid="character-relationship-target">
        <NuxtLink
          v-if="link"
          :to="link"
          class="underline decoration-input underline-offset-4 hover:decoration-foreground"
          >{{ name }}</NuxtLink
        >
        <template v-else>{{ name }}</template>
      </p>
      <p class="text-sm wrap-anywhere" data-testid="character-relationship-name">
        {{ relationship.name }}
      </p>
      <p
        v-if="event"
        class="text-caption wrap-anywhere text-muted-foreground"
        data-testid="character-relationship-date"
      >
        <template v-if="event.isOrphaned">
          <PhWarning size="16" class="inline align-[-3px] text-warning" aria-hidden="true" />
          {{ $t("entity.character.relationship.lostDate", { date: event.writtenDate }) }}
        </template>
        <template v-else>{{ event.writtenDate }}</template>
      </p>
      <p
        v-if="mark"
        class="mt-0.5 flex items-center gap-1.5 text-caption text-muted-foreground"
        data-testid="character-relationship-mark"
      >
        <PhEyeClosed size="16" class="shrink-0" aria-hidden="true" />
        {{ $t(`entity.character.relationship.${mark}`) }}
      </p>
    </div>

    <UiDropdownMenu v-if="!readOnly">
      <UiDropdownMenuTrigger as-child>
        <UiButton
          :id="`relationship-menu-${relationship.id}`"
          type="button"
          size="icon-sm"
          variant="ghost"
          class="shrink-0"
          :class="ghostOpen"
          :aria-label="$t('entity.character.relationship.actions', { name })"
          data-testid="character-relationship-menu"
        >
          <PhDotsThreeVertical size="22" weight="bold" />
        </UiButton>
      </UiDropdownMenuTrigger>

      <UiDropdownMenuContent align="end" :collision-padding="20">
        <UiDropdownMenuItem
          class="flex items-center gap-[1ch]"
          data-testid="character-relationship-edit"
          @select="emit('edit')"
        >
          <PhPencilSimple size="18" />
          {{ $t("ui.action.edit") }}
        </UiDropdownMenuItem>
        <UiDropdownMenuItem
          class="flex items-center gap-[1ch]"
          data-testid="character-relationship-toggle"
          @select="emit('toggle')"
        >
          <PhEye v-if="relationship.hidden" size="18" />
          <PhEyeClosed v-else size="18" />
          {{ $t(`entity.character.relationship.${relationship.hidden ? "show" : "hide"}`) }}
        </UiDropdownMenuItem>
        <UiDropdownMenuSeparator />
        <UiDropdownMenuItem
          class="flex items-center gap-[1ch]"
          :class="itemDestructive"
          data-testid="character-relationship-delete"
          @select="emit('delete')"
        >
          <PhTrash size="18" />
          {{ $t("entity.character.relationship.delete") }}
        </UiDropdownMenuItem>
      </UiDropdownMenuContent>
    </UiDropdownMenu>
  </div>
</template>
