<script lang="ts" setup>
import { PhCornersOut, PhMinus, PhPlus } from "@phosphor-icons/vue"
import { useVueFlow } from "@xyflow/vue"

const { fit } = defineProps<{ fit: { padding: `${number}%`; maxZoom: number } }>()

const { zoomIn, zoomOut, fitView } = useVueFlow()

const actions = [
  { key: "zoomIn", icon: PhPlus, run: () => zoomIn() },
  { key: "zoomOut", icon: PhMinus, run: () => zoomOut() },
  { key: "fit", icon: PhCornersOut, run: () => fitView(fit) }
]
</script>

<template>
  <div
    class="absolute bottom-4 left-4 z-5 grid rounded-md border border-border bg-card"
    data-testid="map-controls"
  >
    <UiButton
      v-for="{ key, icon, run } in actions"
      :key
      type="button"
      size="icon-sm"
      variant="ghost"
      :title="$t(`entity.map.${key}`)"
      :aria-label="$t(`entity.map.${key}`)"
      :data-testid="`map-${key}`"
      @click="run"
    >
      <component :is="icon" size="16" weight="bold" />
    </UiButton>
  </div>
</template>
