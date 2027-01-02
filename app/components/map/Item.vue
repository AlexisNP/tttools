<script lang="ts" setup>
import { PhCalendarBlank, PhEyeClosed, PhPlus, PhRepeat, PhWarning } from "@phosphor-icons/vue"
import { Handle, Position } from "@xyflow/vue"
import type { RelationshipTarget } from "@@/models/Relationships"
import { clickable, focusRing } from "@/lib/interactive"
import { NuxtLink } from "#components"
import { targetName } from "~/utils/character/relationshipForm"
import { targetLink } from "~/utils/character/targetLink"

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

const PRIVATE_LABELS = {
  character: "targetCharacter",
  category: "targetCategory",
  event: "targetEvent"
} as const

const isCharacter = computed(() => target.type === "character")
const event = computed(() => target.event)
const isPrivate = computed(() => target.isPrivate && !event.value?.isOrphaned)
const name = computed(() => targetName(target))

const link = computed(() => (readOnly ? targetLink(target, true) : undefined))
const element = computed(() => {
  if (!readOnly) return "button"
  return link.value ? NuxtLink : "div"
})
const attributes = computed(() => {
  if (!readOnly) return { type: "button", "aria-pressed": isSelected }
  return link.value ? { to: link.value, draggable: false } : {}
})

const look = computed(() => {
  if (isCharacter.value) {
    return [
      "w-30 justify-items-center gap-1.5 rounded-md border-2 p-1 text-center",
      isSelected ? "border-foreground" : "border-transparent"
    ]
  }
  return [
    "min-w-36 max-w-48",
    event.value
      ? [
          "event-button grain group gap-1 rounded-sm px-2.5 py-2 text-left hover:no-underline!",
          isPrivate.value && "is-hidden"
        ]
      : "justify-items-center rounded-md border border-(--fg-color) bg-(--bg-color) px-4 py-2.5 text-center text-(--fg-color)",
    `element-${target.color ?? "none"}`,
    isSelected && "outline-2 outline-offset-2 outline-foreground"
  ]
})

function handleKeydown(event: KeyboardEvent) {
  const step = STEPS[event.key]
  if (readOnly || !step) return
  event.preventDefault()
  const distance = event.shiftKey ? 50 : 10
  emit("move", step[0] * distance, step[1] * distance)
}
</script>

<template>
  <div
    class="relative"
    :class="{ 'rounded-sm bg-background': event }"
    :data-testid="`map-item-${target.type}`"
  >
    <component
      :is="element"
      v-bind="attributes"
      class="pointer-events-auto grid text-sm leading-tight font-medium"
      :class="[focusRing, readOnly || clickable, look]"
      data-testid="map-item"
      @click="readOnly || emit('select')"
      @keydown="handleKeydown"
    >
      <CharacterPortrait v-if="isCharacter" :image="target.portraitPath" variant="map" />
      <span
        class="max-w-full wrap-anywhere"
        :class="{ 'line-clamp-3 group-hover:underline': event }"
      >
        <template v-if="isPrivate">
          <PhEyeClosed size="14" class="inline align-[-2px]" aria-hidden="true" />
          <span class="sr-only">
            {{ $t(`entity.character.relationship.${PRIVATE_LABELS[target.type]}`) }}
          </span>
        </template>
        {{ name }}
      </span>
      <span v-if="event" class="flex items-start gap-1.5 text-xs">
        <component
          :is="event.isOrphaned ? PhWarning : PhCalendarBlank"
          size="14"
          class="shrink-0"
          aria-hidden="true"
        />
        <span class="min-w-0 wrap-anywhere">
          <template v-if="event.isOrphaned">
            <span aria-hidden="true">{{ event.writtenDate }}</span>
            <span class="sr-only">
              {{ $t("entity.character.relationship.lostDate", { date: event.writtenDate }) }}
            </span>
          </template>
          <template v-else>{{ event.writtenDate }}</template>
        </span>
        <template v-if="event.repeats">
          <PhRepeat size="14" class="shrink-0" aria-hidden="true" />
          <span class="sr-only">{{ $t("entity.map.repeats") }}</span>
        </template>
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
