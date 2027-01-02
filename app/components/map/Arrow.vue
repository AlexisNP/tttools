<script lang="ts" setup>
import { PhEyeClosed } from "@phosphor-icons/vue"
import { BaseEdge, EdgeLabelRenderer, useInternalNode } from "@xyflow/vue"
import { arrowWidth, inkOf, type RelationshipArrow } from "~/utils/character/relationshipMap"
import { relationshipPath, type Box } from "~/utils/character/relationshipPath"

defineOptions({ inheritAttrs: false })

const { arrow, isAtEvent = false } = defineProps<{
  id: string
  arrow: RelationshipArrow
  startName: string
  endName: string
  isAtEvent?: boolean
  markerEnd?: string
}>()

const start = useInternalNode(() => arrow.start)
const end = useInternalNode(() => arrow.end)

function toBox(node: typeof start.value): Box | undefined {
  const { width, height } = node?.measured ?? {}
  if (!node || !width || !height) return undefined
  const { x, y } = node.internals.positionAbsolute
  return { x: x + width / 2, y: y + height / 2, width, height }
}

const drawn = computed(() => {
  const from = toBox(start.value)
  const to = toBox(end.value)
  return from && to && relationshipPath(from, to, arrow.isMutual)
})
</script>

<template>
  <template v-if="drawn">
    <BaseEdge
      :id
      :path="drawn.path"
      :marker-end
      :interaction-width="0"
      :style="{
        stroke: arrow.color ? inkOf(arrow.color) : undefined,
        strokeWidth: arrowWidth(arrow),
        strokeDasharray: arrow.isHidden ? '5 5' : undefined
      }"
    />
    <EdgeLabelRenderer>
      <ul
        class="absolute flex max-w-44 flex-col items-center gap-0.5 bg-background text-center text-caption leading-snug wrap-anywhere text-foreground"
        :style="{
          transform: `translate(-50%, -50%) translate(${drawn.label.x}px, ${drawn.label.y}px)`
        }"
        data-testid="map-arrow"
      >
        <li
          v-for="{ id: nameId, name, hidden, color } in arrow.names"
          :key="nameId"
          class="max-w-full px-1.5"
          :class="color && `element-${color} rounded-sm bg-(--bg-color) text-(--fg-color)`"
        >
          <span aria-hidden="true">
            <PhEyeClosed v-if="hidden" size="14" class="mr-1 inline align-[-2px]" />{{ name }}
          </span>
          <span class="sr-only">
            {{
              $t(`entity.map.${isAtEvent ? "arrowToEvent" : "arrow"}`, {
                described: startName,
                name,
                other: endName
              })
            }}
            <template v-if="hidden">({{ $t("entity.character.relationship.hidden") }})</template>
          </span>
        </li>
      </ul>
    </EdgeLabelRenderer>
  </template>
</template>
