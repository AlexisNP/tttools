<script setup lang="ts">
import type { HTMLAttributes } from "vue"
import { cn } from "@/lib/utils"
import { DialogClose } from "reka-ui"
import { PhX } from "@phosphor-icons/vue"

const props = defineProps<{ class?: HTMLAttributes["class"] }>()
</script>

<template>
  <div data-slot="sheet-header" :class="cn('flex flex-col gap-1.5 p-4', props.class)">
    <slot />

    <DialogClose class="absolute top-4 right-4" as-child>
      <UiButton size="icon" variant="ghost" class="size-7 text-muted-foreground">
        <PhX size="14" />
        <span class="sr-only">{{ $t("ui.action.close") }}</span>
      </UiButton>
    </DialogClose>
  </div>
</template>
