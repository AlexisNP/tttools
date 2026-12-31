<script lang="ts" setup>
import { PhX } from "@phosphor-icons/vue"
import type { Relationship, RelationshipTarget } from "@@/models/Relationships"
import { targetName } from "~/utils/character/relationshipForm"

const { target, targets, worldId } = defineProps<{
  target: RelationshipTarget
  targets: RelationshipTarget[]
  worldId: number
}>()

const emit = defineEmits<{ remove: []; close: [] }>()

const relationships = defineModel<Relationship[]>({ required: true })

const id = useId()
const isCharacter = computed(() => target.type === "character")
const name = computed(() => targetName(target))
</script>

<template>
  <section
    class="grid grid-cols-1 content-start gap-4 bg-card p-5"
    :aria-labelledby="`${id}-title`"
    data-testid="map-panel"
  >
    <div class="flex items-start justify-between gap-2">
      <Heading :id="`${id}-title`" level="h2" class="min-w-0 wrap-anywhere">{{ name }}</Heading>
      <UiButton
        type="button"
        size="icon-sm"
        variant="ghost"
        class="shrink-0"
        :title="$t('ui.action.close')"
        :aria-label="$t('ui.action.close')"
        data-testid="map-panel-close"
        @click="emit('close')"
      >
        <PhX size="20" />
      </UiButton>
    </div>

    <CharacterRelationshipRows
      v-if="isCharacter"
      :key="target.id"
      v-model="relationships"
      :character="{ id: target.id, name: target.name, worldId }"
      :targets
    >
      <template #empty>{{ $t("entity.map.none", { name }) }}</template>
    </CharacterRelationshipRows>
    <p v-else class="text-sm text-muted-foreground" data-testid="map-panel-category">
      {{ $t("entity.map.categoryNote") }}
    </p>

    <NuxtLink
      v-if="isCharacter"
      :to="`/my/characters/${target.id}`"
      class="justify-self-start text-sm text-primary-strong underline underline-offset-4 hover:text-foreground"
      data-testid="map-panel-see"
    >
      {{ $t("entity.map.see") }}
    </NuxtLink>

    <div class="grid justify-items-start gap-1.5">
      <UiButton
        type="button"
        size="sm"
        variant="destructive"
        :aria-describedby="isCharacter ? `${id}-remove` : undefined"
        data-testid="map-panel-remove"
        @click="emit('remove')"
      >
        {{ $t("entity.map.remove") }}
      </UiButton>
      <p v-if="isCharacter" :id="`${id}-remove`" class="text-caption text-muted-foreground">
        {{ $t("entity.map.removeHint") }}
      </p>
    </div>
  </section>
</template>
