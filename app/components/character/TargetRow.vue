<script lang="ts" setup>
import { PhEyeClosed } from "@phosphor-icons/vue"
import type { CalendarEvent } from "@@/models/CalendarEvent"
import type { RelationshipTarget } from "@@/models/Relationships"
import { splitAtMatch } from "~/utils/character/characterMentions"
import { targetName } from "~/utils/character/relationshipForm"

const { target, query } = defineProps<{ target: RelationshipTarget; query: string }>()

const parts = computed(() => {
  const [before, match, after] = splitAtMatch(targetName(target), query)
  return { before, match, after }
})
const tile = computed<CalendarEvent | undefined>(
  () =>
    target.event && {
      id: target.id,
      title: target.name,
      startDate: target.event.date,
      hidden: target.isPrivate,
      category: target.color ? { name: "", color: target.color } : null
    }
)
</script>

<template>
  <span v-if="tile" class="grid min-w-0 flex-1 grid-cols-1 gap-0.5" :title="target.name">
    <CalendarEventTile :event="tile" />
    <span class="flex justify-between gap-2 px-1.25 text-xs text-muted-foreground md:px-2">
      <span class="min-w-0 wrap-anywhere">{{ target.event?.writtenDate }}</span>
      <span v-if="target.isPrivate" class="flex shrink-0 items-center gap-1">
        <PhEyeClosed size="14" aria-hidden="true" />
        {{ $t("entity.character.private") }}
      </span>
    </span>
  </span>
  <template v-else>
    <CharacterRelationshipPicture :target variant="thumbnail" />
    <span class="min-w-0 flex-1 leading-snug wrap-anywhere">
      {{ parts.before }}<strong v-if="parts.match">{{ parts.match }}</strong
      >{{ parts.after }}
      <span v-if="target.type === 'category'" class="block text-xs text-muted-foreground">
        {{ $t("entity.category.nameSingular") }}
      </span>
    </span>
    <span
      v-if="target.isPrivate"
      class="flex shrink-0 items-center gap-1 text-xs text-muted-foreground"
    >
      <PhEyeClosed size="14" aria-hidden="true" />
      {{
        $t(`entity.character.${target.type === "category" ? "category.form.isHidden" : "private"}`)
      }}
    </span>
  </template>
</template>
