<script setup lang="ts">
import { PhWarning } from "@phosphor-icons/vue"
import type { ForcedState } from "../forcedStates"

const props = withDefaults(
  defineProps<{
    /** States joined by "+" ("on+hover"): hover, focus and active are forced, the slot does the rest */
    state?: string
    label?: string
    /** An accessibility issue the specimen has today: shown, and left out of the axe check */
    knownIssue?: string
  }>(),
  { state: "default", label: undefined, knownIssue: undefined }
)

const forcedStates: ForcedState[] = ["hover", "focus", "active"]

const forced = computed(() => {
  const tokens = props.state.split("+")
  const states = forcedStates.filter((state) => tokens.includes(state))
  return states.length > 0 ? states.join(" ") : undefined
})
</script>

<template>
  <div
    data-testid="kit-specimen"
    :data-kit-state="forced"
    :data-kit-known-issue="knownIssue ? '' : undefined"
    class="relative flex flex-col items-start gap-1"
  >
    <span v-if="label" class="text-2xs text-muted-foreground">{{ label }}</span>
    <slot />
    <span
      v-if="knownIssue"
      data-testid="kit-known-issue"
      class="absolute -top-2 -right-2 text-amber-500"
      :title="knownIssue"
    >
      <PhWarning size="16" weight="fill" aria-hidden="true" />
      <span class="sr-only">Known issue: {{ knownIssue }}</span>
    </span>
  </div>
</template>
