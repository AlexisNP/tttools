<script lang="ts" setup>
import { useEventListener } from "@vueuse/core"

const props = defineProps<{
  root: HTMLElement | null
}>()

const { currentRPGDate } = storeToRefs(useCalendar())

const isOpen = ref(false)
const moon = shallowRef<HTMLElement>()
const label = ref("")

function close() {
  isOpen.value = false
}

function handlePointerOver(event: PointerEvent) {
  if (event.pointerType === "touch") return

  const hovered = (event.target as Element).closest<HTMLElement>("[data-label]")
  if (!hovered) return close()

  moon.value = hovered
  label.value = hovered.dataset.label ?? ""
  isOpen.value = true
}

useEventListener(() => props.root, "pointerover", handlePointerOver)
useEventListener(() => props.root, "pointerleave", close)
watch(currentRPGDate, close)
</script>

<template>
  <UiTooltipProvider :delay-duration="0" disable-hoverable-content>
    <UiTooltip :open="isOpen" @update:open="(open) => !open && close()">
      <UiTooltipTrigger as-child :reference="moon">
        <span class="hidden" />
      </UiTooltipTrigger>
      <UiTooltipContent>
        <p data-testid="moon-tooltip">{{ label }}</p>
      </UiTooltipContent>
    </UiTooltip>
  </UiTooltipProvider>
</template>
