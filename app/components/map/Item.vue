<script lang="ts" setup>
import { PhEyeClosed, PhPlus } from "@phosphor-icons/vue"
import { Handle, Position, useVueFlow } from "@xyflow/vue"
import type { RelationshipTarget } from "@@/models/Relationships"
import { clickable, focusRing } from "@/lib/interactive"
import { NuxtLink } from "#components"
import { targetName } from "~/utils/character/relationshipForm"

const {
  target,
  readOnly = false,
  isSelected = false
} = defineProps<{
  target: RelationshipTarget
  readOnly?: boolean
  isSelected?: boolean
}>()

const emit = defineEmits<{ select: []; move: [dx: number, dy: number]; link: [] }>()

const STEPS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1]
}

const isCharacter = computed(() => target.type === "character")
const name = computed(() => targetName(target))

const element = computed(() => {
  if (!readOnly) return "button"
  return isCharacter.value && target.shortId ? NuxtLink : "div"
})
const attributes = computed(() => {
  if (!readOnly) return { type: "button", "aria-pressed": isSelected }
  return target.shortId ? { to: characterPath(target.shortId), draggable: false } : {}
})

const { screenToFlowPosition, setCenter, getViewport } = useVueFlow()

function handleFocus({ currentTarget }: FocusEvent) {
  const item = currentTarget as HTMLElement
  const frame = item.closest(".vue-flow")?.getBoundingClientRect()
  if (!frame || !item.matches(":focus-visible")) return
  const { left, right, top, bottom } = item.getBoundingClientRect()
  const isInside =
    left >= frame.left && right <= frame.right && top >= frame.top && bottom <= frame.bottom
  if (isInside) return
  const { x, y } = screenToFlowPosition({ x: (left + right) / 2, y: (top + bottom) / 2 })
  setCenter(x, y, { zoom: getViewport().zoom })
}

function handleKeydown(event: KeyboardEvent) {
  const step = STEPS[event.key]
  if (readOnly || !step) return
  event.preventDefault()
  const distance = event.shiftKey ? 50 : 10
  emit("move", step[0] * distance, step[1] * distance)
}
</script>

<template>
  <div class="relative" :data-testid="`map-item-${target.type}`">
    <component
      :is="element"
      v-bind="attributes"
      class="pointer-events-auto grid justify-items-center gap-1.5 rounded-md text-center text-sm leading-tight font-medium"
      :class="[
        focusRing,
        readOnly || clickable,
        isCharacter
          ? ['w-30 border-2 p-1', isSelected ? 'border-foreground' : 'border-transparent']
          : [
              'min-w-36 max-w-48 border border-(--fg-color) bg-(--bg-color) px-4 py-2.5 text-(--fg-color)',
              `element-${target.color ?? 'none'}`,
              isSelected && 'outline-2 outline-offset-2 outline-foreground'
            ]
      ]"
      data-testid="map-item"
      @click="readOnly || emit('select')"
      @focus="handleFocus"
      @keydown="handleKeydown"
    >
      <CharacterPortrait v-if="isCharacter" :image="target.portraitPath" variant="map" />
      <span class="max-w-full wrap-anywhere">
        <template v-if="target.isPrivate">
          <PhEyeClosed size="14" class="inline align-[-2px]" aria-hidden="true" />
          <span class="sr-only">
            {{
              $t(
                `entity.character.relationship.${isCharacter ? "targetCharacter" : "targetCategory"}`
              )
            }}
          </span>
        </template>
        {{ name }}
      </span>
    </component>

    <Handle
      type="target"
      :position="Position.Top"
      :is-connectable-start="false"
      class="map-aim"
      aria-hidden="true"
    />
    <Handle
      v-if="isCharacter && readOnly"
      type="source"
      :position="Position.Top"
      class="map-aim"
      aria-hidden="true"
    />
    <Handle
      v-else-if="isCharacter"
      type="source"
      :position="Position.Right"
      :is-connectable-end="false"
      class="map-link"
      :title="$t('entity.map.link', { name })"
      aria-hidden="true"
      data-testid="map-link"
      @click.stop="emit('link')"
    >
      <PhPlus size="14" weight="bold" />
    </Handle>
  </div>
</template>

<style scoped>
.map-aim {
  top: 50%;
  left: 50%;
  opacity: 0;
  pointer-events: none;
}

.map-link {
  top: 38px;
  right: 24px;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 9999px;
  background-color: var(--primary);
  color: var(--primary-foreground);
}

.map-link::before {
  position: absolute;
  inset: -8px;
  content: "";
}

.map-link:hover {
  background-color: var(--primary-hover);
}

.map-link > :deep(svg) {
  pointer-events: none;
}
</style>
