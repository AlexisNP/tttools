<script lang="ts" setup>
import { PhPlusCircle } from "@phosphor-icons/vue"

defineProps<{
  label: string
}>()

const emit = defineEmits(["on-click"])
</script>

<template>
  <UiCard
    class="h-full lg:w-fit border-dashed border-input bg-background text-foreground transition-colors hover:bg-muted"
    has-click
    :label
    @on-click="emit('on-click')"
  >
    <UiCardHeader class="h-full justify-center items-center text-center gap-0">
      <PhPlusCircle size="38" weight="fill" aria-hidden="true" />

      <UiCardTitle>
        {{ label }}
      </UiCardTitle>
    </UiCardHeader>
  </UiCard>
</template>
