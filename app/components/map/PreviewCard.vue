<script lang="ts" setup>
import { PhEye, PhEyeClosed } from "@phosphor-icons/vue"
import type { RelationshipMap } from "@@/models/RelationshipMaps"

defineProps<{ map: RelationshipMap }>()
</script>

<template>
  <UiCard
    class="grid h-full w-full content-start gap-1.5 px-5 py-4"
    :link="`/my/maps/${map.id}`"
    :label="map.name"
    data-testid="map-card"
  >
    <UiCardTitle>{{ map.name }}</UiCardTitle>
    <p class="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-caption text-muted-foreground">
      <span class="inline-flex items-center gap-1.5">
        <PhEyeClosed v-if="map.hidden" size="16" aria-hidden="true" />
        <PhEye v-else size="16" aria-hidden="true" />
        {{ $t(`entity.map.${map.hidden ? "private" : "public"}`) }}
      </span>
      <span>{{ $t("entity.map.items", { count: map.itemNb ?? 0 }, map.itemNb ?? 0) }}</span>
    </p>
  </UiCard>
</template>
