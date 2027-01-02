<script lang="ts" setup>
import { PhCalendarBlank, PhRepeat, PhX } from "@phosphor-icons/vue"
import type { Relationship, RelationshipTarget } from "@@/models/Relationships"
import { textLink } from "@/lib/interactive"
import { targetName } from "~/utils/character/relationshipForm"
import { targetLink } from "~/utils/character/targetLink"

const { target, targets, worldId } = defineProps<{
  target: RelationshipTarget
  targets: RelationshipTarget[]
  worldId: number
}>()

const emit = defineEmits<{ remove: []; close: [] }>()

const relationships = defineModel<Relationship[]>({ required: true })

const id = useId()
const isCharacter = computed(() => target.type === "character")
const event = computed(() => target.event)
const name = computed(() => targetName(target))

const link = computed(() => {
  const to = targetLink(target, false)
  if (!to) return undefined
  if (isCharacter.value) return { to, label: "see" }
  return { to, label: event.value?.isOrphaned ? "fixDate" : "seeOnCalendar" }
})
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

    <div v-if="event" class="grid gap-1 text-sm" data-testid="map-panel-event">
      <p class="flex items-start gap-1.5 wrap-anywhere">
        <PhCalendarBlank size="16" class="mt-0.5 shrink-0" aria-hidden="true" />
        {{ event.writtenDate }}
      </p>
      <p v-if="event.repeats" class="flex items-start gap-1.5">
        <PhRepeat size="16" class="mt-0.5 shrink-0" aria-hidden="true" />
        {{ $t("entity.map.repeats") }}
      </p>
      <p class="wrap-anywhere text-muted-foreground">{{ event.calendar.name }}</p>
    </div>
    <WarningNote v-if="event?.isOrphaned" data-testid="map-panel-lost">
      {{ $t("entity.map.lostDate") }}
    </WarningNote>

    <CharacterRelationshipRows
      v-if="isCharacter"
      :key="target.id"
      v-model="relationships"
      :character="{ id: target.id, name: target.name, worldId }"
      :targets
    >
      <template #empty>{{ $t("entity.map.none", { name }) }}</template>
    </CharacterRelationshipRows>
    <p v-else class="text-sm text-muted-foreground" data-testid="map-panel-note">
      {{ $t(`entity.map.${event ? "eventNote" : "categoryNote"}`) }}
    </p>

    <NuxtLink
      v-if="link"
      :to="link.to"
      class="justify-self-start text-sm"
      :class="textLink"
      data-testid="map-panel-see"
    >
      {{ $t(`entity.map.${link.label}`) }}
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
