<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import {
  ConnectionLineType,
  MarkerType,
  VueFlow,
  type Connection,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeDragEvent,
  type NodeProps,
  type VueFlowInstance
} from "@xyflow/vue"
import "@xyflow/vue/base.css"
import { useStorage } from "@vueuse/core"
import { MAP_REACH, type MapItem, type MapRelationship } from "@@/models/RelationshipMaps"
import type { RelationshipTarget } from "@@/models/Relationships"
import { MapArrow as ArrowOnMap, MapItem as ItemOnMap } from "#components"
import { arrangeItems, type ItemSize } from "~/utils/character/arrangeItems"
import { targetName } from "~/utils/character/relationshipForm"
import {
  arrowWidth,
  groupRelationships,
  inkOf,
  itemKey,
  type RelationshipArrow
} from "~/utils/character/relationshipMap"

type ItemNode = Node<{ target: RelationshipTarget }>
type ArrowEdge = Edge<{
  arrow: RelationshipArrow
  startName: string
  endName: string
  isAtEvent: boolean
}>

const FIT = { padding: "8%", maxZoom: 1 } as const
const OVERVIEW_FROM = 13
const ARROW_HEAD = 27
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
  canUndo?: boolean
}>()

const emit = defineEmits<{
  select: [key: string | undefined]
  moved: [items: MapItem[]]
  arranged: [items: MapItem[]]
  undo: []
  link: [link: { start: RelationshipTarget; end?: RelationshipTarget }]
}>()

const id = useId()

const { isMd } = useScreen()
const hasOverview = computed(() => isMd.value && items.length >= OVERVIEW_FROM)
const isOverviewOpen = useStorage("map-overview", true)

const canvas = useTemplateRef<ComponentPublicInstance>("canvas")
const element = computed(() => canvas.value?.$el as HTMLElement | undefined)
let flow: VueFlowInstance | undefined
function handleInit(instance: VueFlowInstance) {
  flow = instance
}

function reveal(item: Element | null | undefined) {
  if (!flow || !element.value || !item) return
  const frame = element.value.getBoundingClientRect()
  const { left, right, top, bottom } = item.getBoundingClientRect()
  const isInside =
    left >= frame.left && right <= frame.right && top >= frame.top && bottom <= frame.bottom
  if (isInside) return
  const { x, y } = flow.screenToFlowPosition({ x: (left + right) / 2, y: (top + bottom) / 2 })
  void flow.setCenter(x, y, { zoom: flow.getViewport().zoom })
}

function findItem(key: string | undefined) {
  return element.value?.querySelector(`[data-id="${key}"] [data-testid="map-item"]`)
}

function handleFocus({ target }: FocusEvent) {
  const item = (target as Element).closest('[data-testid="map-item"]:focus-visible')
  if (item) reveal(item)
}

let hadSize = false
useResizeObserver(element, () => {
  if (hadSize && selected) requestAnimationFrame(() => reveal(findItem(selected)))
  hadSize = true
})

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
watch(
  () => items.length,
  async (count, previous) => {
    if (count <= previous) return
    await nextTick()
    void flow?.fitView(FIRST_VIEW)
  }
)

const targets = computed(() => new Map(items.map(({ target }) => [itemKey(target), target])))

const edges = computed(() =>
  groupRelationships(relationships).flatMap((arrow): ArrowEdge[] => {
    const start = targets.value.get(arrow.start)
    const end = targets.value.get(arrow.end)
    if (!start || !end) return []
    const headSize = ARROW_HEAD / arrowWidth(arrow)
    return [
      {
        id: `${arrow.start}>${arrow.end}`,
        type: "arrow",
        source: arrow.start,
        target: arrow.end,
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: headSize,
          height: headSize,
          ...(arrow.color && { color: inkOf(arrow.color) })
        },
        ariaLabel: "",
        domAttributes: { "aria-hidden": true },
        data: {
          arrow,
          startName: targetName(start),
          endName: targetName(end),
          isAtEvent: end.type === "event"
        }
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

async function handleMove(key: string, dx: number, dy: number) {
  place(key, ({ x, y }) => ({ x: x + dx, y: y + dy }))
  await nextTick()
  reveal(findItem(key))
}

function arrangedItems(): MapItem[] | undefined {
  const sizes = items.flatMap(({ target }): ItemSize[] => {
    const key = itemKey(target)
    const { width, height } = flow?.getInternalNode(key)?.measured ?? {}
    return width && height ? [{ key, width, height }] : []
  })
  if (sizes.length < items.length) return undefined
  const places = arrangeItems(sizes, groupRelationships(relationships))
  return items.map((item, index) => ({
    ...item,
    x: withinReach(places[index]!.x),
    y: withinReach(places[index]!.y)
  }))
}

async function showEverything() {
  await nextTick()
  void flow?.fitView(FIT)
}

function handleArrange() {
  const arranged = arrangedItems()
  if (!arranged) return
  if (arranged.some(({ x, y }, index) => x !== items[index]!.x || y !== items[index]!.y)) {
    emit("arranged", arranged)
  }
  void showEverything()
}

function handleUndo() {
  emit("undo")
  void showEverything()
}

function arrange() {
  const arranged = arrangedItems()
  if (!arranged) return
  emit("moved", arranged)
  void showEverything()
}
defineExpose({ arrange })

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
    ref="canvas"
    v-model:nodes="nodes"
    :edges
    :node-types
    :edge-types
    class="map-canvas grain"
    :style="'--grain-strength: 0.25'"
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
    :min-zoom="0.05"
    :max-zoom="2"
    fit-view
    :fit-view-options="FIRST_VIEW"
    :zoom-on-scroll="!readOnly"
    :prevent-scrolling="!readOnly"
    :pro-options="{ hideAttribution: true }"
    @init="handleInit"
    @focusin="handleFocus"
    @connect="handleConnect"
    @node-drag-stop="handleDragStop"
    @pane-click="emit('select', undefined)"
  >
    <MapOverview v-if="hasOverview && isOverviewOpen" />
    <MapControls
      v-model:overview="isOverviewOpen"
      :fit="FIT"
      :read-only
      :can-arrange="items.length > 1"
      :can-undo
      :has-overview
      @arrange="handleArrange"
      @undo="handleUndo"
    />
  </VueFlow>
</template>

<style scoped>
.map-canvas {
  overflow: clip !important;
  --xy-background-color: transparent;
  --xy-edge-stroke: var(--foreground);
  --xy-connectionline-stroke: var(--primary);
  --xy-connectionline-stroke-width: 2;
}
</style>
