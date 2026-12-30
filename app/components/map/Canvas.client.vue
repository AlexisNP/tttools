<script lang="ts" setup>
import {
  ConnectionLineType,
  MarkerType,
  VueFlow,
  type Connection,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeDragEvent,
  type NodeProps
} from "@xyflow/vue"
import "@xyflow/vue/base.css"
import { MAP_REACH, type MapItem, type MapRelationship } from "@@/models/RelationshipMaps"
import type { RelationshipTarget } from "@@/models/Relationships"
import { MapArrow as ArrowOnMap, MapItem as ItemOnMap } from "#components"
import { targetName } from "~/utils/character/relationshipForm"
import {
  groupRelationships,
  itemKey,
  type RelationshipArrow
} from "~/utils/character/relationshipMap"

type ItemNode = Node<{ target: RelationshipTarget }>
type ArrowEdge = Edge<{ arrow: RelationshipArrow; startName: string; endName: string }>

const FIT = { padding: "8%", maxZoom: 1 } as const
const FIRST_VIEW = { ...FIT, minZoom: 0.7 } as const

const {
  items,
  relationships,
  readOnly = false,
  selected
} = defineProps<{
  items: MapItem[]
  relationships: MapRelationship[]
  readOnly?: boolean
  selected?: string
}>()

const emit = defineEmits<{
  select: [key: string | undefined]
  moved: [items: MapItem[]]
  link: [link: { start: RelationshipTarget; end?: RelationshipTarget }]
}>()

const id = useId()

const nodes = shallowRef<ItemNode[]>([])
watch(
  () => items,
  () => {
    nodes.value = items.map(({ target, x, y }) => ({
      id: itemKey(target),
      type: "item",
      position: { x, y },
      data: { target },
      domAttributes: { "aria-roledescription": undefined }
    }))
  },
  { immediate: true }
)

const targets = computed(() => new Map(items.map(({ target }) => [itemKey(target), target])))

const edges = computed(() =>
  groupRelationships(relationships).flatMap((arrow): ArrowEdge[] => {
    const start = targets.value.get(arrow.start)
    const end = targets.value.get(arrow.end)
    if (!start || !end) return []
    return [
      {
        id: `${arrow.start}>${arrow.end}`,
        type: "arrow",
        source: arrow.start,
        target: arrow.end,
        markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18 },
        ariaLabel: "",
        domAttributes: { "aria-hidden": true },
        data: { arrow, startName: targetName(start), endName: targetName(end) }
      }
    ]
  })
)

function withinReach(value: number) {
  return Math.round(Math.min(Math.max(value, -MAP_REACH), MAP_REACH))
}

function place(key: string, toPlace: (item: MapItem) => { x: number; y: number }) {
  emit(
    "moved",
    items.map((item) => {
      if (itemKey(item.target) !== key) return item
      const { x, y } = toPlace(item)
      return { ...item, x: withinReach(x), y: withinReach(y) }
    })
  )
}

function handleDragStop({ node }: NodeDragEvent<ItemNode>) {
  place(node.id, () => node.position)
}

function handleMove(key: string, dx: number, dy: number) {
  place(key, ({ x, y }) => ({ x: x + dx, y: y + dy }))
}

function isValidConnection({ source, target }: { source: string; target: string }) {
  return source !== target
}

function handleConnect({ source, target }: Connection) {
  const start = targets.value.get(source)
  const end = targets.value.get(target)
  if (start && end) emit("link", { start, end })
}

function ItemType({ id: key, data }: NodeProps<ItemNode>) {
  return h(ItemOnMap, {
    target: data.target,
    readOnly,
    isSelected: selected === key,
    onSelect: () => emit("select", key),
    onMove: (dx: number, dy: number) => handleMove(key, dx, dy),
    onLink: () => emit("link", { start: data.target })
  })
}
ItemType.inheritAttrs = false

function ArrowType({ id: key, data, markerEnd }: EdgeProps<ArrowEdge>) {
  return data && h(ArrowOnMap, { id: key, ...data, markerEnd })
}
ArrowType.inheritAttrs = false

const nodeTypes = { item: ItemType }
const edgeTypes = { arrow: ArrowType }
</script>

<template>
  <VueFlow
    :id
    v-model:nodes="nodes"
    :edges
    :node-types
    :edge-types
    class="map-canvas"
    data-testid="map-canvas"
    :nodes-draggable="!readOnly"
    :nodes-connectable="!readOnly"
    :nodes-focusable="false"
    :edges-focusable="false"
    :edges-reconnectable="false"
    :elements-selectable="false"
    disable-keyboard-a11y
    :delete-key-code="null"
    :selection-key-code="null"
    :multi-selection-key-code="null"
    :pan-activation-key-code="null"
    :connect-on-click="false"
    :connection-radius="70"
    :connection-line-type="ConnectionLineType.Straight"
    :is-valid-connection
    :default-marker-color="null"
    :min-zoom="0.2"
    :max-zoom="2"
    fit-view
    :fit-view-options="FIRST_VIEW"
    :zoom-on-scroll="!readOnly"
    :prevent-scrolling="!readOnly"
    @connect="handleConnect"
    @node-drag-stop="handleDragStop"
    @pane-click="emit('select', undefined)"
  >
    <MapControls :fit="FIT" />
  </VueFlow>
</template>

<style scoped>
.map-canvas {
  overflow: clip !important;
  --xy-background-color: transparent;
  --xy-edge-stroke: var(--foreground);
  --xy-edge-stroke-width: 1.5;
  --xy-connectionline-stroke: var(--primary);
  --xy-connectionline-stroke-width: 2;
  --xy-attribution-background-color: transparent;
}

.map-canvas :deep(.vue-flow__attribution a) {
  color: var(--muted-foreground);
}
</style>
