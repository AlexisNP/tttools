<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import {
  PhArrowUUpLeft,
  PhCornersOut,
  PhGraph,
  PhMinus,
  PhPictureInPicture,
  PhPlus
} from "@phosphor-icons/vue"
import { useVueFlow } from "@xyflow/vue"

const { fit } = defineProps<{
  fit: { padding: `${number}%`; maxZoom: number }
  readOnly?: boolean
  canArrange?: boolean
  canUndo?: boolean
  hasOverview?: boolean
}>()

const emit = defineEmits<{ arrange: []; undo: [] }>()

const isOverviewOpen = defineModel<boolean>("overview", { required: true })

const { zoomIn, zoomOut, fitView } = useVueFlow()

const actions = [
  { key: "zoomIn", icon: PhPlus, run: () => zoomIn() },
  { key: "zoomOut", icon: PhMinus, run: () => zoomOut() },
  { key: "fit", icon: PhCornersOut, run: () => fitView(fit) }
]

const arrangeButton = useTemplateRef<ComponentPublicInstance>("arrangeButton")
function undo() {
  emit("undo")
  ;(arrangeButton.value?.$el as HTMLElement | undefined)?.focus()
}
</script>

<template>
  <div
    class="@container pointer-events-none absolute bottom-4 left-4 z-5 flex items-end gap-2"
    :class="hasOverview && isOverviewOpen ? 'right-60' : 'right-4'"
  >
    <div
      class="pointer-events-auto grid shrink-0 rounded-md border border-border bg-card"
      data-testid="map-controls"
    >
      <UiButton
        v-if="hasOverview"
        type="button"
        size="icon-sm"
        variant="ghost"
        class="aria-pressed:bg-muted"
        :title="$t('entity.map.overview')"
        :aria-label="$t('entity.map.overview')"
        :aria-pressed="isOverviewOpen"
        data-testid="map-overview-toggle"
        @click="isOverviewOpen = !isOverviewOpen"
      >
        <PhPictureInPicture size="16" weight="bold" />
      </UiButton>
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

    <template v-if="!readOnly">
      <div class="pointer-events-auto shrink-0 rounded-md border border-border bg-card">
        <UiButton
          ref="arrangeButton"
          type="button"
          size="sm"
          variant="ghost"
          class="gap-1.5"
          :disabled="!canArrange"
          data-testid="map-arrange"
          @click="emit('arrange')"
        >
          <PhGraph size="18" />
          {{ $t("entity.map.arrange") }}
        </UiButton>
      </div>
      <div
        v-if="canUndo"
        class="pointer-events-auto shrink-0 rounded-md border border-border bg-card"
      >
        <UiButton
          type="button"
          size="sm"
          variant="ghost"
          class="gap-1.5"
          data-testid="map-arrange-undo"
          @click="undo"
        >
          <PhArrowUUpLeft size="18" />
          <span class="@sm:hidden">{{ $t("entity.map.undo") }}</span>
          <span class="@max-sm:hidden">{{ $t("entity.map.undoArrange") }}</span>
        </UiButton>
      </div>
      <p
        v-else
        class="mb-2 ml-1 min-w-0 text-caption text-muted-foreground @max-sm:hidden"
        data-testid="map-hint"
      >
        {{ $t("entity.map.hint") }}
      </p>
    </template>
  </div>
</template>
