<script lang="ts" setup>
import type { ComponentPublicInstance } from "vue"
import { PhMagnifyingGlass } from "@phosphor-icons/vue"

defineProps<{
  kind: "events" | "characters"
  label: string
}>()

const query = defineModel<string>({ required: true })

const field = useTemplateRef<ComponentPublicInstance>("field")

defineExpose({
  focus: () => (field.value?.$el as HTMLElement | undefined)?.focus()
})
</script>

<template>
  <div class="relative">
    <PhMagnifyingGlass
      size="18"
      class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
      aria-hidden="true"
    />
    <UiInput
      ref="field"
      v-model="query"
      type="search"
      autocomplete="off"
      class="pl-9"
      :placeholder="label"
      :aria-label="label"
      :data-testid="`${kind}-search`"
    />
  </div>
</template>
