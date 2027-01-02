<script lang="ts" setup>
import { MiniMap, type InternalNode } from "@xyflow/vue"
import type { RelationshipTarget } from "@@/models/Relationships"
import { inkOf } from "~/utils/character/relationshipMap"

function colorOf({ data }: InternalNode): string {
  const { type, color } = (data as { target: RelationshipTarget }).target
  return type === "character" ? "var(--input)" : inkOf(color)
}
</script>

<template>
  <MiniMap
    class="map-overview overflow-hidden rounded-md border border-popover-border"
    :width="200"
    :height="132"
    :node-color="colorOf"
    :node-stroke-width="0"
    :mask-stroke-width="1.5"
    :aria-label="$t('entity.map.overviewLabel')"
    pannable
    data-testid="map-overview"
  />
</template>

<style scoped>
.map-overview {
  margin: 1rem;
  cursor: grab;
  --xy-minimap-background-color: var(--card);
  --xy-minimap-mask-background-color: color-mix(in srgb, var(--foreground) 16%, transparent);
  --xy-minimap-mask-stroke-color: var(--primary-strong);
}

.map-overview:active {
  cursor: grabbing;
}
</style>
